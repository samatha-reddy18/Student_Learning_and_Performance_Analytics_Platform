import { query } from '../config/db';
import {
  CORE_JAVA_CURRICULUM,
  WEB_DEV_CURRICULUM,
  seedCurriculumTopicsForCourse,
} from './curriculum';
import { recalculateAssessmentTotalMarks } from '../services/gradingService';
import { refreshStudentRecommendations } from '../services/recommendationService';

/**
 * Ensures Core Java Programming (JAVA101) and Web Development (WEB101)
 * with all requested module groups and topics, sample learning materials
 * (PDF, PPT, VIDEO, LINK, NOTES, PRACTICE), questions, assessments, and
 * realistic student submissions exist — even on already-seeded databases.
 */
export async function ensureInstructorCourses(): Promise<void> {
  // Find primary instructor (Prof. Arjun Mehta) or any instructor
  const insRes = await query<{ id: number }>(
    `SELECT id FROM users WHERE role = 'INSTRUCTOR' ORDER BY CASE WHEN email = 'arjun.mehta@edupulse.edu' THEN 0 ELSE 1 END, id ASC LIMIT 1`
  );
  if (insRes.rows.length === 0) return;
  const arjunId = Number(insRes.rows[0].id);

  // Upsert Core Java Programming
  const javaRes = await query<{ id: number }>(
    `INSERT INTO courses (code, title, description, category, duration, instructor_id, is_active)
     VALUES ('JAVA101', 'Core Java Programming',
             'Learn Java programming fundamentals, object-oriented programming, and exception handling.',
             'Programming', '10 Weeks', $1, TRUE)
     ON CONFLICT (code) DO UPDATE SET
       title = EXCLUDED.title,
       description = EXCLUDED.description,
       duration = COALESCE(courses.duration, EXCLUDED.duration),
       instructor_id = EXCLUDED.instructor_id
     RETURNING id`,
    [arjunId]
  );
  const javaId = Number(javaRes.rows[0].id);

  // Upsert Web Development
  const webRes = await query<{ id: number }>(
    `INSERT INTO courses (code, title, description, category, duration, instructor_id, is_active)
     VALUES ('WEB101', 'Web Development',
             'Learn how to develop responsive and interactive websites using HTML, CSS, and JavaScript.',
             'Web Engineering', '8 Weeks', $1, TRUE)
     ON CONFLICT (code) DO UPDATE SET
       title = EXCLUDED.title,
       description = EXCLUDED.description,
       duration = COALESCE(courses.duration, EXCLUDED.duration),
       instructor_id = EXCLUDED.instructor_id
     RETURNING id`,
    [arjunId]
  );
  const webId = Number(webRes.rows[0].id);

  // Add realistic contact numbers & qualifications if missing
  await query(`UPDATE users SET phone = '+91 98765 00001', qualification = 'Ph.D. Educational Technology' WHERE email = 'admin@edupulse.edu' AND phone IS NULL`);
  await query(`UPDATE users SET phone = '+91 98765 10101', qualification = 'M.Tech Computer Science' WHERE email = 'arjun.mehta@edupulse.edu' AND phone IS NULL`);
  await query(`UPDATE users SET phone = '+91 98765 10202', qualification = 'Ph.D. Machine Learning' WHERE email = 'priya.nair@edupulse.edu' AND phone IS NULL`);
  await query(`UPDATE users SET phone = '+91 98765 200' || LPAD(id::text, 2, '0') WHERE role = 'STUDENT' AND phone IS NULL`);

  // Seed all requested topics in order
  const javaTopics = await seedCurriculumTopicsForCourse(javaId, CORE_JAVA_CURRICULUM);
  const webTopics = await seedCurriculumTopicsForCourse(webId, WEB_DEV_CURRICULUM);

  // Enroll existing students into Core Java & Web Development
  const stuRes = await query<{ id: number; email: string }>(
    `SELECT id, email FROM users WHERE role = 'STUDENT' ORDER BY id ASC`
  );
  const students = stuRes.rows;
  for (const s of students) {
    await query(
      `INSERT INTO enrollments (course_id, student_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [javaId, s.id]
    );
    await query(
      `INSERT INTO enrollments (course_id, student_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [webId, s.id]
    );
  }

  // Check if Java materials already exist before inserting sample data
  const matCheck = await query<{ cnt: string }>(
    `SELECT COUNT(*) AS cnt FROM learning_materials WHERE course_id IN ($1, $2)`,
    [javaId, webId]
  );
  if (Number(matCheck.rows[0]?.cnt || 0) === 0) {
    const sampleMaterials = [
      {
        course_id: javaId,
        topic_id: javaTopics['JDK, JRE, and JVM'] || null,
        topic: 'JDK, JRE, and JVM',
        title: 'JDK vs JRE vs JVM Architecture Slides',
        desc: 'Visual presentation explaining bytecode compilation and JVM execution lifecycle.',
        type: 'PPT',
        url: 'https://docs.oracle.com/javase/tutorial/getStarted/intro/definition.html',
        content:
          'JVM (Java Virtual Machine): Executes platform-independent Java bytecode and translates it to native machine code at runtime.\nJRE (Java Runtime Environment): Provides the JVM plus core runtime libraries needed to run Java applications.\nJDK (Java Development Kit): Includes the JRE plus development tools such as javac compiler and debugger.',
      },
      {
        course_id: javaId,
        topic_id: javaTopics['Classes and objects'] || null,
        topic: 'Classes and objects',
        title: 'Object-Oriented Programming in Java (Complete PDF Notes)',
        desc: 'Downloadable guide covering classes, constructors, this/static keywords, and encapsulation.',
        type: 'PDF',
        url: null,
        content:
          'Encapsulation: Wrapping data fields as private and exposing controlled access through public getter and setter methods.\nConstructor: A special block invoked automatically when instantiating an object with the new keyword to initialize state.\nStatic keyword: Associates a variable or method with the class itself rather than individual object instances.',
      },
      {
        course_id: javaId,
        topic_id: javaTopics['Try and catch'] || null,
        topic: 'Try and catch',
        title: 'Java Exception Handling Video Walkthrough',
        desc: 'Step-by-step video tutorial covering try-catch, multiple catch blocks, finally, and custom exceptions.',
        type: 'VIDEO',
        url: 'https://www.youtube.com/watch?v=1XAfapkBQjk',
        content:
          'Try-catch block: Isolates risky runtime code inside try and handles thrown exception objects gracefully inside catch.\nFinally block: Executes cleanup code regardless of whether an exception occurred or was caught.',
      },
      {
        course_id: javaId,
        topic_id: javaTopics['StringBuffer and StringBuilder'] || null,
        topic: 'StringBuffer and StringBuilder',
        title: 'Arrays & Strings Coding Practice Exercises',
        desc: '10 hands-on Java exercises comparing immutable String vs StringBuilder performance.',
        type: 'PRACTICE',
        url: null,
        content:
          '1. Reverse a string using StringBuilder.\n2. Check whether a string is a palindrome.\n3. Find the second-largest value in a 1D integer array.\n4. Add two 3x3 multidimensional matrices.\n5. Count vowels and consonants using String methods.',
      },
      {
        course_id: webId,
        topic_id: webTopics['Flexbox'] || null,
        topic: 'Flexbox',
        title: 'Interactive CSS Flexbox & Grid Guide',
        desc: 'External reference covering justify-content, align-items, wrapping, and responsive media queries.',
        type: 'LINK',
        url: 'https://css-tricks.com/snippets/css/a-guide-to-flexbox/',
        content:
          'Flexbox: A one-dimensional CSS layout module for aligning and distributing space among items in a row or column.\nCSS Grid: A two-dimensional layout system supporting explicit rows and columns for complex responsive designs.',
      },
      {
        course_id: webId,
        topic_id: webTopics['Variables: var, let, and const'] || null,
        topic: 'Variables: var, let, and const',
        title: 'Modern JavaScript Fundamentals Lecture Notes',
        desc: 'Clear comparison of var, let, const scoping rules, hoisting, and ES6 arrow functions.',
        type: 'NOTES',
        url: null,
        content:
          'let: Block-scoped variable declaration that can be reassigned but not re-declared in the same scope.\nconst: Block-scoped binding that cannot be reassigned after initialization.\nArrow functions: Concise ES6 function syntax that lexically binds the surrounding this context.',
      },
      {
        course_id: webId,
        topic_id: webTopics['Form validation'] || null,
        topic: 'Form validation',
        title: 'DOM Manipulation & Form Validation Practice Lab',
        desc: 'Build a registration form with live input events, error messages, and Local Storage persistence.',
        type: 'PRACTICE',
        url: null,
        content:
          'Task 1: Select form inputs with document.querySelector.\nTask 2: Attach an input event listener to validate email format.\nTask 3: Prevent empty submission with event.preventDefault().\nTask 4: Save submitted profile JSON in localStorage.',
      },
      {
        course_id: webId,
        topic_id: webTopics['Fetch API and basic API requests'] || null,
        topic: 'Fetch API and basic API requests',
        title: 'Async JavaScript & Fetch API Crash Course',
        desc: 'Video explanation of Promises, async/await, JSON parsing, and handling HTTP responses.',
        type: 'VIDEO',
        url: 'https://www.youtube.com/watch?v=cuEtnrL9-H0',
        content:
          'Fetch API: A modern Promise-based browser interface for making asynchronous HTTP requests and parsing JSON responses.',
      },
    ];

    for (const m of sampleMaterials) {
      await query(
        `INSERT INTO learning_materials
           (course_id, topic_id, uploaded_by, title, topic, description, material_type, external_url, content_text, is_published)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE)`,
        [m.course_id, m.topic_id, arjunId, m.title, m.topic, m.desc, m.type, m.url, m.content]
      );
    }
  }

  // Seed Core Java & Web questions if absent
  const qCheck = await query<{ cnt: string }>(
    `SELECT COUNT(*) AS cnt FROM questions WHERE course_id IN ($1, $2)`,
    [javaId, webId]
  );
  if (Number(qCheck.rows[0]?.cnt || 0) === 0) {
    const javaQs = [
      { topic: 'JDK, JRE, and JVM', diff: 'EASY', marks: 2, ai: false, status: 'APPROVED',
        text: 'Which component executes Java bytecode (.class files) across different operating systems?',
        a: 'javac compiler', b: 'Java Virtual Machine (JVM)', c: 'HTML Browser', d: 'SQL Engine', correct: 'B',
        exp: 'The JVM interprets and JIT-compiles platform-independent bytecode for the host OS.' },
      { topic: 'Type casting', diff: 'MEDIUM', marks: 2, ai: true, status: 'APPROVED',
        text: 'Which type of casting in Java happens automatically when converting int to double?',
        a: 'Narrowing (explicit) casting', b: 'Widening (implicit) casting', c: 'Object slicing', d: 'Manual parsing', correct: 'B',
        exp: 'Widening conversion moves a smaller type (int) into a larger compatible type (double) with no data loss.' },
      { topic: 'StringBuffer and StringBuilder', diff: 'MEDIUM', marks: 2, ai: true, status: 'APPROVED',
        text: 'Why is StringBuilder generally faster than String for repeated concatenation inside a loop?',
        a: 'StringBuilder is mutable and modifies its buffer in place', b: 'StringBuilder skips memory allocation completely', c: 'String cannot store numbers', d: 'StringBuilder only runs on Linux', correct: 'A',
        exp: 'String is immutable, creating new objects each time, while StringBuilder mutates a resizable character buffer.' },
      { topic: 'Encapsulation', diff: 'EASY', marks: 2, ai: false, status: 'APPROVED',
        text: 'How is encapsulation typically implemented in a Java class?',
        a: 'Declaring all fields public static', b: 'Keeping fields private with public getter/setter methods', c: 'Removing all constructors', d: 'Extending Object twice', correct: 'B',
        exp: 'Private fields protect internal state while getters and setters enforce validation rules.' },
      { topic: 'Method overriding', diff: 'MEDIUM', marks: 2, ai: true, status: 'APPROVED',
        text: 'Method overriding in Java is an example of which OOP concept?',
        a: 'Compile-time polymorphism', b: 'Runtime polymorphism', c: 'Encapsulation', d: 'Type erasure', correct: 'B',
        exp: 'Dynamic method dispatch resolves overridden methods based on the actual object instance at runtime.' },
      { topic: 'Finally block', diff: 'EASY', marks: 2, ai: false, status: 'APPROVED',
        text: 'When does the finally block execute in a Java try-catch-finally statement?',
        a: 'Only when no exception occurs', b: 'Only when a catch block fails', c: 'Always after try/catch completes (unless JVM halts)', d: 'Never inside main()', correct: 'C',
        exp: 'The finally block ensures cleanup logic runs regardless of whether an exception was thrown.' },
      { topic: 'Custom exceptions', diff: 'HARD', marks: 3, ai: true, status: 'PENDING_REVIEW',
        text: 'To create a checked custom exception in Java, which class should your custom exception extend?',
        a: 'RuntimeException', b: 'Exception', c: 'String', d: 'Scanner', correct: 'B',
        exp: 'Extending Exception creates a checked exception enforced by the compiler; RuntimeException creates an unchecked one.' },
      { topic: 'Interfaces', diff: 'MEDIUM', marks: 2, ai: true, status: 'PENDING_REVIEW',
        text: 'Which keyword does a Java class use to adopt an interface?',
        a: 'extends', b: 'inherits', c: 'implements', d: 'imports', correct: 'C',
        exp: 'Classes use implements for interfaces and extends for superclasses.' },
    ];

    const webQs = [
      { topic: 'HTML forms', diff: 'EASY', marks: 2, ai: false, status: 'APPROVED',
        text: 'Which HTML attribute specifies the URL where form data should be sent upon submission?',
        a: 'href', b: 'action', c: 'src', d: 'placeholder', correct: 'B',
        exp: 'The action attribute defines the destination endpoint for HTML form submissions.' },
      { topic: 'Box model', diff: 'MEDIUM', marks: 2, ai: true, status: 'APPROVED',
        text: 'In the CSS Box Model, which property adds space strictly inside the element border around its content?',
        a: 'margin', b: 'padding', c: 'outline', d: 'z-index', correct: 'B',
        exp: 'Padding separates content from the border; margin creates outer space between elements.' },
      { topic: 'Flexbox', diff: 'EASY', marks: 2, ai: false, status: 'APPROVED',
        text: 'In a horizontal flex container (flex-direction: row), which property aligns items horizontally along the main axis?',
        a: 'align-items', b: 'justify-content', c: 'grid-template', d: 'float', correct: 'B',
        exp: 'justify-content controls main-axis alignment while align-items handles the cross axis.' },
      { topic: 'Variables: var, let, and const', diff: 'MEDIUM', marks: 2, ai: true, status: 'APPROVED',
        text: 'Which JavaScript variable declaration is block-scoped and cannot be reassigned?',
        a: 'var', b: 'let', c: 'const', d: 'global', correct: 'C',
        exp: 'const creates a block-scoped binding that disallows reassignment.' },
      { topic: 'Form validation', diff: 'MEDIUM', marks: 2, ai: true, status: 'APPROVED',
        text: 'Which DOM method stops a form from reloading the page during custom JavaScript validation?',
        a: 'event.stopReload()', b: 'event.preventDefault()', c: 'window.halt()', d: 'document.block()', correct: 'B',
        exp: 'event.preventDefault() cancels the browser’s default form submission reload so JS validation can run.' },
      { topic: 'Fetch API and basic API requests', diff: 'MEDIUM', marks: 2, ai: true, status: 'APPROVED',
        text: 'Which method parses the JSON body of a Fetch API Response object?',
        a: 'response.parseJSON()', b: 'response.json()', c: 'JSON.fetch(response)', d: 'response.read()', correct: 'B',
        exp: 'response.json() returns a Promise that resolves with the parsed JavaScript object.' },
      { topic: 'Local storage', diff: 'EASY', marks: 2, ai: true, status: 'PENDING_REVIEW',
        text: 'What data type can browser localStorage store directly as values?',
        a: 'Only strings', b: 'Only binary images', c: 'Only SQL tables', d: 'Only DOM nodes', correct: 'A',
        exp: 'localStorage stores string key-value pairs; objects must be serialized using JSON.stringify().' },
    ];

    const javaQIds: number[] = [];
    for (const q of javaQs) {
      const res = await query<{ id: number }>(
        `INSERT INTO questions
           (course_id, created_by, approved_by, topic, difficulty, question_text,
            option_a, option_b, option_c, option_d, correct_option, explanation, marks,
            is_ai_generated, ai_provider, status, approved_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
         RETURNING id`,
        [
          javaId, arjunId, q.status === 'APPROVED' ? arjunId : null,
          q.topic, q.diff, q.text, q.a, q.b, q.c, q.d, q.correct, q.exp, q.marks,
          q.ai, q.ai ? 'builtin-nlp' : 'manual', q.status,
          q.status === 'APPROVED' ? new Date().toISOString() : null,
        ]
      );
      if (q.status === 'APPROVED') javaQIds.push(Number(res.rows[0].id));
    }

    const webQIds: number[] = [];
    for (const q of webQs) {
      const res = await query<{ id: number }>(
        `INSERT INTO questions
           (course_id, created_by, approved_by, topic, difficulty, question_text,
            option_a, option_b, option_c, option_d, correct_option, explanation, marks,
            is_ai_generated, ai_provider, status, approved_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
         RETURNING id`,
        [
          webId, arjunId, q.status === 'APPROVED' ? arjunId : null,
          q.topic, q.diff, q.text, q.a, q.b, q.c, q.d, q.correct, q.exp, q.marks,
          q.ai, q.ai ? 'builtin-nlp' : 'manual', q.status,
          q.status === 'APPROVED' ? new Date().toISOString() : null,
        ]
      );
      if (q.status === 'APPROVED') webQIds.push(Number(res.rows[0].id));
    }

    // Create Assessments for Core Java & Web Dev
    const startIso = new Date(Date.now() - 10 * 86400000).toISOString();
    const endIso = new Date(Date.now() + 20 * 86400000).toISOString();

    const javaAssRes = await query<{ id: number }>(
      `INSERT INTO assessments
         (course_id, created_by, title, description, topics_json, duration_minutes, passing_marks_pct, passing_marks, is_published, results_released, start_date, end_date, due_date)
       VALUES ($1,$2,$3,$4,$5,25,50,6,TRUE,TRUE,$6,$7,$7)
       RETURNING id`,
      [
        javaId, arjunId,
        'Core Java Assessment 1: OOP, Strings & Exceptions',
        'Evaluates JVM fundamentals, type casting, StringBuilder, encapsulation, method overriding, and finally blocks.',
        JSON.stringify(['JDK, JRE, and JVM', 'Type casting', 'StringBuffer and StringBuilder', 'Encapsulation', 'Method overriding', 'Finally block']),
        startIso, endIso,
      ]
    );
    const javaAssId = Number(javaAssRes.rows[0].id);
    for (let i = 0; i < javaQIds.length; i++) {
      await query(
        `INSERT INTO assessment_questions (assessment_id, question_id, question_order, marks) VALUES ($1,$2,$3,2)`,
        [javaAssId, javaQIds[i], i + 1]
      );
    }
    await recalculateAssessmentTotalMarks(javaAssId);

    const webAssRes = await query<{ id: number }>(
      `INSERT INTO assessments
         (course_id, created_by, title, description, topics_json, duration_minutes, passing_marks_pct, passing_marks, is_published, results_released, start_date, end_date, due_date)
       VALUES ($1,$2,$3,$4,$5,20,50,6,TRUE,TRUE,$6,$7,$7)
       RETURNING id`,
      [
        webId, arjunId,
        'Web Development Quiz: HTML, CSS, Flexbox & JS',
        'Covers HTML forms, CSS box model, Flexbox alignment, const scoping, DOM validation, and Fetch API.',
        JSON.stringify(['HTML forms', 'Box model', 'Flexbox', 'Variables: var, let, and const', 'Form validation', 'Fetch API and basic API requests']),
        startIso, endIso,
      ]
    );
    const webAssId = Number(webAssRes.rows[0].id);
    for (let i = 0; i < webQIds.length; i++) {
      await query(
        `INSERT INTO assessment_questions (assessment_id, question_id, question_order, marks) VALUES ($1,$2,$3,2)`,
        [webAssId, webQIds[i], i + 1]
      );
    }
    await recalculateAssessmentTotalMarks(webAssId);

    // Seed graded attempts so LearningMate-style Overview (Advanced/Proficient/Intermediate/Basic + Struggling/Excelling) looks realistic!
    const scorePatterns = [
      [1, 1, 1, 1, 1, 1], // 100% Advanced
      [1, 1, 1, 1, 1, 0], // 83.3% Advanced
      [1, 1, 1, 1, 0, 0], // 66.7% Proficient
      [1, 0, 0, 1, 0, 1], // 50% Intermediate
      [1, 0, 0, 0, 0, 1], // 33.3% Basic / Lagging
      [0, 0, 0, 1, 0, 0], // 16.7% Basic / Lagging
    ];

    async function seedPatternAttempt(assessmentId: number, studentId: number, pattern: number[], daysAgo: number) {
      const qRows = await query(
        `SELECT aq.question_id, aq.marks, q.correct_option
         FROM assessment_questions aq
         JOIN questions q ON q.id = aq.question_id
         WHERE aq.assessment_id = $1
         ORDER BY aq.question_order ASC`,
        [assessmentId]
      );
      let obtained = 0;
      let total = 0;
      const ansToInsert: Array<[number, string, boolean, number]> = [];
      for (let i = 0; i < qRows.rows.length; i++) {
        const q = qRows.rows[i];
        const marks = Number(q.marks || 2);
        total += marks;
        const shouldPass = pattern[i % pattern.length] === 1;
        const wrongOpt = q.correct_option === 'A' ? 'B' : 'A';
        const chosen = shouldPass ? q.correct_option : wrongOpt;
        const awarded = shouldPass ? marks : 0;
        obtained += awarded;
        ansToInsert.push([Number(q.question_id), chosen, shouldPass, awarded]);
      }
      const pct = total > 0 ? Math.round((obtained / total) * 10000) / 100 : 0;
      const submittedAt = new Date(Date.now() - daysAgo * 86400000).toISOString();
      const startedAt = new Date(Date.now() - daysAgo * 86400000 - 15 * 60000).toISOString();
      const expiresAt = new Date(Date.now() - daysAgo * 86400000 + 10 * 60000).toISOString();

      const attRes = await query<{ id: number }>(
        `INSERT INTO assessment_attempts
           (assessment_id, student_id, status, started_at, expires_at, submitted_at, score_obtained, total_marks, percentage, passed)
         VALUES ($1,$2,'SUBMITTED',$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (assessment_id, student_id) DO NOTHING
         RETURNING id`,
        [assessmentId, studentId, startedAt, expiresAt, submittedAt, obtained, total, pct, pct >= 50]
      );
      if (attRes.rows.length === 0) return;
      const attId = Number(attRes.rows[0].id);
      for (const [qId, sel, ok, aw] of ansToInsert) {
        await query(
          `INSERT INTO attempt_answers (attempt_id, question_id, selected_option, is_correct, marks_awarded, answered_at)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [attId, qId, sel, ok, aw, submittedAt]
        );
      }
    }

    for (let i = 0; i < students.length; i++) {
      await seedPatternAttempt(javaAssId, students[i].id, scorePatterns[i % scorePatterns.length], i + 1);
      await seedPatternAttempt(webAssId, students[i].id, scorePatterns[(i + 1) % scorePatterns.length], i + 2);
      await refreshStudentRecommendations(students[i].id);
    }

    // Seed initial topic completions so student progress bars look meaningful right away
    const javaTopicIds = Object.values(javaTopics);
    const webTopicIds = Object.values(webTopics);
    for (let i = 0; i < students.length; i++) {
      const javaDoneCount = Math.min(javaTopicIds.length, 6 + (i % 4) * 5);
      const webDoneCount = Math.min(webTopicIds.length, 5 + ((i + 1) % 4) * 5);
      for (let j = 0; j < javaDoneCount; j++) {
        await query(
          `INSERT INTO topic_completions (student_id, topic_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [students[i].id, javaTopicIds[j]]
        );
      }
      for (let j = 0; j < webDoneCount; j++) {
        await query(
          `INSERT INTO topic_completions (student_id, topic_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [students[i].id, webTopicIds[j]]
        );
      }
    }
  }
}
