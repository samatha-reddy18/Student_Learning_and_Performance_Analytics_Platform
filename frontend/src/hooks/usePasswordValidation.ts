/**
 * Reusable password validation for change-password forms.
 * Returns inline error messages per field, or null if valid.
 */

export interface PwFields {
  current_password: string;
  new_password: string;
  confirm_password: string;
}

export interface PwErrors {
  current_password: string | null;
  new_password: string | null;
  confirm_password: string | null;
}

export function validatePasswords(pw: PwFields): PwErrors {
  const errors: PwErrors = {
    current_password: null,
    new_password: null,
    confirm_password: null,
  };

  if (!pw.current_password) {
    errors.current_password = 'Current password is required.';
  }

  if (pw.new_password.length > 0 && pw.new_password.length < 8) {
    errors.new_password = 'Password must contain at least 8 characters.';
  } else if (pw.new_password && pw.current_password && pw.new_password === pw.current_password) {
    errors.new_password = '⚠️ New password cannot be the same as your current password.';
    errors.current_password = '⚠️ Both passwords are the same — please choose a different new password.';
  }

  if (pw.confirm_password && pw.new_password !== pw.confirm_password) {
    errors.confirm_password = 'New password and confirm password do not match.';
  }

  return errors;
}

export function hasErrors(errors: PwErrors): boolean {
  return Object.values(errors).some((e) => e !== null);
}

/** Maps backend error messages to user-friendly inline messages */
export function mapBackendError(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('current password') || lower.includes('incorrect')) {
    return 'Current password is incorrect.';
  }
  if (lower.includes('at least') || lower.includes('minimum') || lower.includes('short')) {
    return 'Password must contain at least 8 characters.';
  }
  return raw;
}
