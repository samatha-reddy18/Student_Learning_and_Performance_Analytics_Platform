import { query } from '../config/db';

export interface TopicGroupDef {
  group: string;
  topics: string[];
}

export const CORE_JAVA_CURRICULUM: TopicGroupDef[] = [
  {
    group: 'Introduction to Java',
    topics: [
      'What is Java?',
      'Features of Java',
      'JDK, JRE, and JVM',
      'Installing Java and setting up the environment',
      'First Java program',
    ],
  },
  {
    group: 'Variables and Data Types',
    topics: [
      'Variables and constants',
      'Primitive data types',
      'Non-primitive data types',
      'Type casting',
      'User input using Scanner',
    ],
  },
  {
    group: 'Operators and Control Statements',
    topics: [
      'Arithmetic operators',
      'Relational operators',
      'Logical operators',
      'If, if-else, and nested if',
      'Switch statement',
      'For, while, and do-while loops',
      'Break and continue',
    ],
  },
  {
    group: 'Arrays and Strings',
    topics: [
      'One-dimensional arrays',
      'Multidimensional arrays',
      'Array operations',
      'String class',
      'String methods',
      'StringBuffer and StringBuilder',
    ],
  },
  {
    group: 'Classes and Objects',
    topics: [
      'Introduction to OOP',
      'Classes and objects',
      'Constructors',
      'Methods',
      'This keyword',
      'Static keyword',
      'Encapsulation',
    ],
  },
  {
    group: 'Inheritance',
    topics: [
      'Introduction to inheritance',
      'Single inheritance',
      'Multilevel inheritance',
      'Hierarchical inheritance',
      'Super keyword',
      'Method overriding',
    ],
  },
  {
    group: 'Polymorphism and Abstraction',
    topics: [
      'Compile-time polymorphism',
      'Method overloading',
      'Runtime polymorphism',
      'Abstract classes',
      'Interfaces',
    ],
  },
  {
    group: 'Exception Handling',
    topics: [
      'Types of errors',
      'Try and catch',
      'Multiple catch blocks',
      'Finally block',
      'Throw and throws',
      'Custom exceptions',
    ],
  },
];

export const WEB_DEV_CURRICULUM: TopicGroupDef[] = [
  {
    group: 'Introduction to Web Development',
    topics: [
      'What is web development?',
      'Frontend and backend development',
      'How websites work',
      'Introduction to browsers and web servers',
      'Client-server architecture',
    ],
  },
  {
    group: 'HTML Fundamentals',
    topics: [
      'Introduction to HTML',
      'HTML document structure',
      'Headings and paragraphs',
      'Links and images',
      'Lists',
      'Tables',
      'HTML forms',
      'Input elements',
    ],
  },
  {
    group: 'CSS Fundamentals',
    topics: [
      'Introduction to CSS',
      'Inline, internal, and external CSS',
      'Selectors',
      'Colors and backgrounds',
      'Fonts and text styling',
      'Margins and padding',
      'Borders',
      'Box model',
    ],
  },
  {
    group: 'CSS Layout and Responsive Design',
    topics: [
      'Display properties',
      'Positioning',
      'Flexbox',
      'CSS Grid',
      'Media queries',
      'Responsive website design',
    ],
  },
  {
    group: 'JavaScript Fundamentals',
    topics: [
      'Introduction to JavaScript',
      'Variables: var, let, and const',
      'Data types',
      'Operators',
      'Conditional statements',
      'Loops',
      'Functions',
      'Arrays and objects',
    ],
  },
  {
    group: 'DOM Manipulation and Events',
    topics: [
      'Introduction to DOM',
      'Selecting HTML elements',
      'Changing content and styles',
      'Event handling',
      'Click and input events',
      'Form validation',
    ],
  },
  {
    group: 'Advanced JavaScript Basics',
    topics: [
      'Arrow functions',
      'Array methods',
      'Template literals',
      'JSON',
      'Local storage',
      'Fetch API and basic API requests',
    ],
  },
  {
    group: 'Mini Project',
    topics: [
      'Create a personal portfolio website',
      'Build a registration form',
      'Add form validation using JavaScript',
    ],
  },
];

export async function seedCurriculumTopicsForCourse(
  courseId: number,
  groups: TopicGroupDef[]
): Promise<Record<string, number>> {
  const existing = await query<{ id: number; title: string; module_group: string }>(
    `SELECT id, title, module_group FROM topics WHERE course_id = $1`,
    [courseId]
  );
  const existingMap = new Map<string, number>();
  for (const row of existing.rows) {
    existingMap.set(`${row.module_group}::${row.title}`, Number(row.id));
  }

  let order = 0;
  const ids: Record<string, number> = {};
  for (const g of groups) {
    for (const title of g.topics) {
      order++;
      const key = `${g.group}::${title}`;
      if (existingMap.has(key)) {
        ids[title] = existingMap.get(key)!;
        continue;
      }
      const res = await query<{ id: number }>(
        `INSERT INTO topics (course_id, module_group, title, description, topic_order, is_published)
         VALUES ($1, $2, $3, $4, $5, TRUE)
         RETURNING id`,
        [courseId, g.group, title, `Core concepts and hands-on examples for ${title} (${g.group}).`, order]
      );
      ids[title] = Number(res.rows[0].id);
    }
  }
  return ids;
}
