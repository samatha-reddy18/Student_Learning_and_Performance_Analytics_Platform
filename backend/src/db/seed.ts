import bcrypt from 'bcryptjs';
import { query, execSql, initDatabase, closeDatabase } from '../config/db';
import { runMigrations } from './migrate';
import { COURSE_CATALOG_DATA } from './courseData';
import { clearUploadsDir, writeSeededPdfFile, writeSeededTextFile } from './materialFileGen';
import { recalculateAssessmentTotalMarks } from '../services/gradingService';
import { refreshStudentRecommendations } from '../services/recommendationService';

interface QuestionSeed {
  topic: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  question: string;
  options: [string, string, string, string];
  correct: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  isAi?: boolean;
  status?: 'APPROVED' | 'PENDING_REVIEW';
}

const QUESTION_BANK: Record<'JAVA101' | 'WEB101' | 'ML101' | 'DS101', QuestionSeed[]> = {
  JAVA101: [
    {
      topic: 'JDK, JRE, and JVM',
      difficulty: 'EASY',
      question: 'Which component executes Java bytecode (.class files) at runtime?',
      options: ['JDK', 'JVM', 'javadoc', 'Maven'],
      correct: 'B',
      explanation: 'The Java Virtual Machine (JVM) loads, verifies, and executes compiled bytecode.',
    },
    {
      topic: 'Variables',
      difficulty: 'EASY',
      question: 'Which keyword makes a variable constant after initialization in Java?',
      options: ['static', 'final', 'const', 'fixed'],
      correct: 'B',
      explanation: 'Java uses the final keyword to prevent reassignment.',
    },
    {
      topic: 'If-else',
      difficulty: 'EASY',
      question: 'Which loop is guaranteed to execute its body at least once?',
      options: ['for', 'while', 'do-while', 'enhanced for'],
      correct: 'C',
      explanation: 'do-while is an exit-controlled loop checking its condition after executing the body.',
    },
    {
      topic: 'Methods',
      difficulty: 'MEDIUM',
      question: 'How are arguments passed to methods in Java?',
      options: ['Strictly pass-by-reference', 'Strictly pass-by-value', 'Pass-by-name', 'Pointers only'],
      correct: 'B',
      explanation: 'Java always passes arguments by value (for objects, the reference value is copied).',
    },
    {
      topic: 'Inheritance',
      difficulty: 'MEDIUM',
      question: 'Which keyword invokes a parent class constructor from a subclass?',
      options: ['this()', 'super()', 'parent()', 'base()'],
      correct: 'B',
      explanation: 'super() must be the first statement in a subclass constructor to invoke the superclass constructor.',
      isAi: true,
    },
    {
      topic: 'Polymorphism',
      difficulty: 'MEDIUM',
      question: 'Method overriding in Java demonstrates which type of polymorphism?',
      options: ['Compile-time polymorphism', 'Runtime polymorphism', 'Static binding', 'Operator overloading'],
      correct: 'B',
      explanation: 'Dynamic method dispatch resolves overridden methods at runtime based on the actual object.',
      isAi: true,
    },
    {
      topic: 'StringBuilder',
      difficulty: 'MEDIUM',
      question: 'Which class is mutable AND thread-safe for string manipulation?',
      options: ['String', 'StringBuilder', 'StringBuffer', 'CharSequence'],
      correct: 'C',
      explanation: 'StringBuffer synchronizes its methods, making it mutable and thread-safe.',
    },
    {
      topic: 'Try and catch',
      difficulty: 'EASY',
      question: 'Which block in Java executes whether or not an exception is thrown?',
      options: ['try', 'catch', 'finally', 'throw'],
      correct: 'C',
      explanation: 'The finally block runs after try/catch for deterministic resource cleanup.',
    },
    {
      topic: 'Map and HashMap',
      difficulty: 'MEDIUM',
      question: 'What is the average time complexity of HashMap.get(key)?',
      options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
      correct: 'A',
      explanation: 'With a well-distributed hashCode(), HashMap lookups run in O(1) average time.',
      isAi: true,
    },
    {
      topic: 'Streams API',
      difficulty: 'HARD',
      question: 'Which Stream method is a terminal operation?',
      options: ['filter()', 'map()', 'sorted()', 'collect()'],
      correct: 'D',
      explanation: 'collect() triggers pipeline evaluation and produces a final collection.',
      isAi: true,
    },
    {
      topic: 'JDBC',
      difficulty: 'MEDIUM',
      question: 'Why should PreparedStatement be preferred over Statement in JDBC?',
      options: ['Faster disk formatting', 'Prevents SQL injection via parameterized queries', 'Replaces JVM GC', 'Avoids connections'],
      correct: 'B',
      explanation: 'PreparedStatement separates SQL structure from user parameters, preventing SQL injection.',
      isAi: true,
      status: 'PENDING_REVIEW',
    },
  ],
  WEB101: [
    {
      topic: 'Semantic HTML',
      difficulty: 'EASY',
      question: 'Which HTML5 tag semantically wraps the primary navigation links?',
      options: ['<div class="top">', '<nav>', '<section>', '<span>'],
      correct: 'B',
      explanation: '<nav> explicitly identifies major navigation blocks for accessibility and SEO.',
    },
    {
      topic: 'Flexbox',
      difficulty: 'EASY',
      question: 'Which CSS property aligns Flexbox items along the main axis?',
      options: ['align-items', 'justify-content', 'place-self', 'float'],
      correct: 'B',
      explanation: 'justify-content controls distribution along the Flexbox main axis.',
    },
    {
      topic: 'CSS Grid',
      difficulty: 'MEDIUM',
      question: 'Which CSS property defines column widths in a Grid layout?',
      options: ['grid-template-columns', 'flex-direction', 'align-content', 'column-gap'],
      correct: 'A',
      explanation: 'grid-template-columns specifies explicit or flexible track sizes for grid columns.',
      isAi: true,
    },
    {
      topic: 'Variables and operators',
      difficulty: 'EASY',
      question: 'Which operator compares both value and data type in JavaScript?',
      options: ['==', '===', '!=', '='],
      correct: 'B',
      explanation: '=== performs strict equality comparison without implicit type coercion.',
    },
    {
      topic: 'Promises and async/await',
      difficulty: 'MEDIUM',
      question: 'What does an async function ALWAYS return in JavaScript?',
      options: ['A boolean', 'A Promise', 'Undefined', 'A callback'],
      correct: 'B',
      explanation: 'Every async function wraps its return value (or thrown error) in a Promise.',
      isAi: true,
    },
    {
      topic: 'Hooks',
      difficulty: 'MEDIUM',
      question: 'Which React hook is used to perform side effects such as API calls?',
      options: ['useState', 'useEffect', 'useId', 'useRef'],
      correct: 'B',
      explanation: 'useEffect runs side effects after render and supports dependency-driven re-runs and cleanup.',
    },
    {
      topic: 'REST APIs',
      difficulty: 'EASY',
      question: 'Which HTTP status code indicates a resource was successfully created?',
      options: ['200 OK', '201 Created', '204 No Content', '400 Bad Request'],
      correct: 'B',
      explanation: '201 Created is the standard REST response for successful POST resource creation.',
    },
    {
      topic: 'MongoDB',
      difficulty: 'MEDIUM',
      question: 'In what binary format does MongoDB store documents internally?',
      options: ['XML', 'BSON', 'CSV', 'YAML'],
      correct: 'B',
      explanation: 'MongoDB stores JSON-like documents as Binary JSON (BSON).',
      isAi: true,
    },
    {
      topic: 'JWT tokens',
      difficulty: 'MEDIUM',
      question: 'Which three base64-encoded parts make up a JSON Web Token?',
      options: ['User, Pass, Salt', 'Header, Payload, Signature', 'Key, Value, Expiry', 'ID, Role, Hash'],
      correct: 'B',
      explanation: 'A JWT consists of Header.Payload.Signature separated by dots.',
    },
    {
      topic: 'bcrypt password hashing',
      difficulty: 'MEDIUM',
      question: 'Why is bcrypt preferred over plain SHA-256 for password storage?',
      options: ['Produces shorter text', 'Adaptive cost factor + built-in salt slows brute-force attacks', 'Reversible decryption', 'Runs only in browser'],
      correct: 'B',
      explanation: 'bcrypt is intentionally slow and includes per-password random salt.',
      isAi: true,
    },
    {
      topic: 'Environment variables',
      difficulty: 'EASY',
      question: 'Why should API keys and DB passwords be stored in .env variables?',
      options: ['Makes JS run faster', 'Keeps secrets out of Git history and configurable per environment', 'Increases CSS specificity', 'Required by HTML5'],
      correct: 'B',
      explanation: 'Environment variables prevent committing credentials and simplify dev/prod configuration.',
      isAi: true,
      status: 'PENDING_REVIEW',
    },
  ],
  ML101: [
    {
      topic: 'ML introduction and types',
      difficulty: 'EASY',
      question: 'Predicting house prices from historical labeled sales is which type of ML?',
      options: ['Clustering', 'Supervised Regression', 'Reinforcement Learning', 'Association Rules'],
      correct: 'B',
      explanation: 'Predicting a continuous target from labeled examples is supervised regression.',
    },
    {
      topic: 'NumPy and Pandas',
      difficulty: 'EASY',
      question: 'Which Pandas accessor selects rows and columns by integer position?',
      options: ['.loc[]', '.iloc[]', '.keys()', '.filter()'],
      correct: 'B',
      explanation: '.iloc[] performs purely integer-position based indexing.',
    },
    {
      topic: 'Data preprocessing',
      difficulty: 'MEDIUM',
      question: 'When should StandardScaler be fit to prevent data leakage?',
      options: ['On the full dataset before splitting', 'On X_train only, then transform X_test', 'On X_test only', 'After model deployment'],
      correct: 'B',
      explanation: 'Fitting on the training split only ensures test statistics never leak into training.',
      isAi: true,
    },
    {
      topic: 'Linear Regression',
      difficulty: 'EASY',
      question: 'Which loss function is minimized in Ordinary Least Squares Linear Regression?',
      options: ['Log Loss', 'Mean Squared Error (MSE)', 'Hinge Loss', 'Gini Impurity'],
      correct: 'B',
      explanation: 'OLS minimizes the sum/mean of squared residuals between predicted and actual values.',
    },
    {
      topic: 'Logistic Regression',
      difficulty: 'MEDIUM',
      question: 'Which activation function maps Logistic Regression logits into [0, 1] probabilities?',
      options: ['ReLU', 'Sigmoid', 'Tanh', 'Step function'],
      correct: 'B',
      explanation: 'Sigmoid σ(z) = 1 / (1 + e^-z) outputs well-calibrated probabilities between 0 and 1.',
      isAi: true,
    },
    {
      topic: 'Decision Trees and Random Forest',
      difficulty: 'MEDIUM',
      question: 'How does Random Forest reduce overfitting compared to a single Decision Tree?',
      options: ['Trains on a single row', 'Combines diverse trees via bagging & random feature subsets', 'Removes all features', 'Uses linear regression only'],
      correct: 'B',
      explanation: 'Ensembling many decorrelated trees dramatically reduces variance.',
    },
    {
      topic: 'KNN and SVM',
      difficulty: 'MEDIUM',
      question: 'What does the Kernel Trick enable in Support Vector Machines (SVM)?',
      options: ['Missing value imputation', 'Non-linear separation in higher-dimensional space implicitly', 'Cluster centroid init', 'Faster CSV parsing'],
      correct: 'B',
      explanation: 'Kernels like RBF compute dot products in high dimensions without explicit coordinate mapping.',
    },
    {
      topic: 'Clustering and K-Means',
      difficulty: 'EASY',
      question: 'Which plot is commonly used to choose K in K-Means clustering?',
      options: ['ROC Curve', 'Elbow Method (WCSS vs K)', 'Confusion Matrix', 'QQ Plot'],
      correct: 'B',
      explanation: 'The Elbow method plots inertia (WCSS) vs K to find diminishing returns.',
      isAi: true,
    },
    {
      topic: 'Model evaluation',
      difficulty: 'HARD',
      question: 'On a heavily imbalanced fraud dataset (1% fraud), which metric is LEAST informative?',
      options: ['F1-Score', 'Precision-Recall AUC', 'Accuracy', 'Recall'],
      correct: 'C',
      explanation: 'Predicting "non-fraud" always gives 99% accuracy while catching zero fraud cases.',
      isAi: true,
    },
    {
      topic: 'Model deployment basics',
      difficulty: 'MEDIUM',
      question: 'Why should you save the preprocessing transformer together with the ML model?',
      options: ['Reduces RAM usage', 'Ensures identical scaling/encoding during live inference', 'Required by HTTP GET', 'Improves font rendering'],
      correct: 'B',
      explanation: 'Bundling them in a Pipeline guarantees live input undergoes identical transformations.',
      isAi: true,
      status: 'PENDING_REVIEW',
    },
  ],
  DS101: [
    {
      topic: 'Introduction to Data Science',
      difficulty: 'EASY',
      question: 'Which stage comes immediately before modeling in a typical Data Science workflow?',
      options: ['Model retirement', 'Data Cleaning & EDA', 'Dashboard color selection', 'DNS configuration'],
      correct: 'B',
      explanation: 'Cleaning and Exploratory Data Analysis prepare reliable features prior to modeling.',
    },
    {
      topic: 'NumPy',
      difficulty: 'EASY',
      question: 'In NumPy, what does axis=0 represent during mean/sum aggregation on a 2D array?',
      options: ['Across rows (column-wise stats)', 'Across columns (row-wise stats)', 'Diagonal only', 'Last element'],
      correct: 'A',
      explanation: 'axis=0 collapses rows, returning one summary statistic per column.',
    },
    {
      topic: 'Pandas',
      difficulty: 'EASY',
      question: 'Which Pandas method summarizes counts, mean, std, and quartiles for numeric columns?',
      options: ['df.head()', 'df.describe()', 'df.columns()', 'df.rename()'],
      correct: 'B',
      explanation: 'df.describe() outputs comprehensive descriptive statistics for numeric columns.',
    },
    {
      topic: 'Data Cleaning',
      difficulty: 'MEDIUM',
      question: 'Which imputation statistic is most robust when a numeric column has extreme outliers?',
      options: ['Mean', 'Median', 'Maximum', 'Range'],
      correct: 'B',
      explanation: 'Unlike the mean, the median is unaffected by extreme skewed outliers.',
      isAi: true,
    },
    {
      topic: 'Statistics and Probability',
      difficulty: 'MEDIUM',
      question: 'A p-value of 0.02 at significance level α = 0.05 means:',
      options: ['Fail to reject null hypothesis', 'Reject the null hypothesis (statistically significant)', 'Data is 98% corrupted', 'Correlation equals 0.02'],
      correct: 'B',
      explanation: 'Since p = 0.02 < α = 0.05, the observed effect is statistically significant.',
      isAi: true,
    },
    {
      topic: 'Data Visualization',
      difficulty: 'EASY',
      question: 'Which chart best visualizes a correlation matrix between numeric variables?',
      options: ['Pie chart', 'Annotated Heatmap', 'Stacked area chart', 'Word cloud'],
      correct: 'B',
      explanation: 'Seaborn heatmaps display pairwise correlation strengths with color gradients clearly.',
    },
    {
      topic: 'Exploratory Data Analysis',
      difficulty: 'MEDIUM',
      question: 'Which plot immediately reveals median, quartiles, and potential outliers?',
      options: ['Boxplot', 'Pie chart', 'Line chart', 'Radar chart'],
      correct: 'A',
      explanation: 'Boxplots highlight Q1, median, Q3, whiskers, and outlier points beyond 1.5*IQR.',
    },
    {
      topic: 'Power BI',
      difficulty: 'EASY',
      question: 'Which formula language is used to write calculated measures in Power BI?',
      options: ['SQL only', 'DAX', 'JSX', 'Bash'],
      correct: 'B',
      explanation: 'Data Analysis Expressions (DAX) powers dynamic measures and KPIs in Power BI.',
      isAi: true,
    },
    {
      topic: 'Tableau',
      difficulty: 'EASY',
      question: 'In Tableau, numeric quantitative fields aggregated on charts are typically called:',
      options: ['Dimensions', 'Measures', 'Captions', 'Filters'],
      correct: 'B',
      explanation: 'Measures are numeric quantitative values; dimensions categorize/slice the data.',
    },
    {
      topic: 'Business Insights',
      difficulty: 'MEDIUM',
      question: 'What distinguishes an actionable business insight from a raw metric?',
      options: ['It uses larger fonts', 'It explains WHY it happened and recommends a decision with impact', 'It hides source dates', 'It removes charts'],
      correct: 'B',
      explanation: 'Insights link quantified evidence directly to a concrete business recommendation.',
      isAi: true,
      status: 'PENDING_REVIEW',
    },
  ],
};

function makeEmail(name: string): string {
  return `${name.toLowerCase().replace(/[^a-z0-9]/g, '')}@edupulse.edu`;
}

export async function seedDatabase(force = false): Promise<void> {
  await runMigrations();

  const existing = await query<{ cnt: string }>('SELECT COUNT(*) AS cnt FROM users');
  if (!force && Number(existing.rows[0]?.cnt || 0) > 0) {
    console.log('[Seed] Database already contains data. Skipping seed.');
    return;
  }

  console.log('[Seed] Wiping any previous data and seeding exact requested dataset...');
  clearUploadsDir();

  // Clear all relational tables cleanly & reset serial sequences
  await execSql(`
    TRUNCATE TABLE
      notifications,
      instructor_activities,
      recommendations,
      material_views,
      topic_completions,
      attempt_answers,
      assessment_attempts,
      assessment_questions,
      assessments,
      questions,
      learning_materials,
      topics,
      enrollments,
      courses,
      users
    RESTART IDENTITY CASCADE;
  `);

  const adminPass = await bcrypt.hash('Admin@123', 10);
  const instructorPass = await bcrypt.hash('Instructor@123', 10);
  const studentPass = await bcrypt.hash('Student@123', 10);

  // ---------- 1. ADMIN & INSTRUCTORS ----------
  const adminRes = await query<{ id: number }>(
    `INSERT INTO users (full_name, email, password_hash, role, department, roll_number, phone, qualification)
     VALUES ($1, $2, $3, 'ADMIN', $4, $5, $6, $7)
     RETURNING id`,
    [
      'Dr. Samatha Reddy',
      'admin@edupulse.edu',
      adminPass,
      'Academic Administration',
      'ADM-001',
      '+91 98480 00001',
      'Ph.D. Computer Science & Academic Director',
    ]
  );
  const adminId = Number(adminRes.rows[0].id);

  const arjunRes = await query<{ id: number }>(
    `INSERT INTO users (full_name, email, password_hash, role, department, roll_number, phone, qualification)
     VALUES ($1, $2, $3, 'INSTRUCTOR', $4, $5, $6, $7)
     RETURNING id`,
    [
      'Prof. Arjun',
      'arjun@edupulse.edu',
      instructorPass,
      'CSE',
      'INS-CSE-001',
      '+91 98480 10101',
      'M.Tech (CSE), Assistant Professor — Java & Full Stack Web',
    ]
  );
  const arjunId = Number(arjunRes.rows[0].id);

  const geetaRes = await query<{ id: number }>(
    `INSERT INTO users (full_name, email, password_hash, role, department, roll_number, phone, qualification)
     VALUES ($1, $2, $3, 'INSTRUCTOR', $4, $5, $6, $7)
     RETURNING id`,
    [
      'Dr. Geeta',
      'geeta@edupulse.edu',
      instructorPass,
      'ML',
      'INS-ML-001',
      '+91 98480 20202',
      'Ph.D. (Machine Learning), Associate Professor — ML & Data Science',
    ]
  );
  const geetaId = Number(geetaRes.rows[0].id);

  const instructorMap = {
    arjun: { id: arjunId, name: 'Prof. Arjun' },
    geeta: { id: geetaId, name: 'Dr. Geeta' },
  };

  // ---------- 2. EXACT 4 COURSES, ALL MODULES, TOPICS & MATERIALS ----------
  const courseIds: Record<string, number> = {};
  const topicIdsByCourse: Record<string, Record<string, number>> = {};

  for (const spec of COURSE_CATALOG_DATA) {
    const ins = instructorMap[spec.instructorKey];
    const cRes = await query<{ id: number }>(
      `INSERT INTO courses (code, title, description, category, duration, instructor_id, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)
       RETURNING id`,
      [spec.code, spec.title, spec.description, spec.category, spec.duration, ins.id]
    );
    const courseId = Number(cRes.rows[0].id);
    courseIds[spec.code] = courseId;
    topicIdsByCourse[spec.code] = {};

    let order = 1;
    let firstMatTitle = '';
    for (const mod of spec.modules) {
      for (const topicTitle of mod.topics) {
        const tRes = await query<{ id: number }>(
          `INSERT INTO topics (course_id, module_group, title, description, topic_order, is_published)
           VALUES ($1, $2, $3, $4, $5, TRUE)
           RETURNING id`,
          [
            courseId,
            mod.module_group,
            topicTitle,
            `${mod.module_group} — ${topicTitle} concepts, examples, and guided resources.`,
            order++,
          ]
        );
        const topicId = Number(tRes.rows[0].id);
        topicIdsByCourse[spec.code][topicTitle] = topicId;

        // Attach EVERY module material (PDF/PPT/Notes/Code/CSV/Practice) directly to this topic
        for (const m of mod.materials) {
          let fileName: string | null = null;
          let filePath: string | null = null;
          let mimeType: string | null = null;

          if (m.generatePdf) {
            const pdf = writeSeededPdfFile({
              courseCode: spec.code,
              courseTitle: spec.title,
              moduleGroup: mod.module_group,
              topic: topicTitle,
              materialTitle: m.title,
              materialType: m.material_type,
              instructorName: ins.name,
              bodyText: m.content,
              youtubeUrl: mod.videoUrl,
            });
            fileName = pdf.fileName;
            filePath = pdf.filePath;
            mimeType = pdf.mimeType;
          } else if (m.ext) {
            const txt = writeSeededTextFile({
              courseCode: spec.code,
              topic: topicTitle,
              materialTitle: m.title,
              ext: m.ext,
              content: m.content,
              mimeType: m.mimeType || 'text/plain',
            });
            fileName = txt.fileName;
            filePath = txt.filePath;
            mimeType = txt.mimeType;
          }

          await query(
            `INSERT INTO learning_materials
               (course_id, topic_id, uploaded_by, title, topic, concept, description, material_type, file_name, file_path, mime_type, external_url, content_text, is_published)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, TRUE)`,
            [
              courseId,
              topicId,
              ins.id,
              m.title,
              topicTitle,
              mod.module_group,
              m.description,
              m.material_type,
              fileName,
              filePath,
              mimeType,
              m.external_url || null,
              m.content,
            ]
          );
          if (!firstMatTitle) firstMatTitle = m.title;
        }

        // Also attach a YouTube Video link material to EVERY topic if module didn't already include VIDEO
        const hasVideo = mod.materials.some((x) => x.material_type === 'VIDEO');
        if (!hasVideo && mod.videoUrl) {
          await query(
            `INSERT INTO learning_materials
               (course_id, topic_id, uploaded_by, title, topic, concept, description, material_type, external_url, content_text, is_published)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 'VIDEO', $8, $9, TRUE)`,
            [
              courseId,
              topicId,
              ins.id,
              mod.videoTitle,
              topicTitle,
              mod.module_group,
              `Recommended YouTube tutorial covering ${topicTitle} (${mod.module_group}).`,
              mod.videoUrl,
              `Watch this curated video tutorial to reinforce ${topicTitle} concepts in ${spec.title}.`,
            ]
          );
        }
      }
    }

    await query(
      `INSERT INTO instructor_activities (instructor_id, course_id, topic_name, concept_name, activity_type, description)
       VALUES ($1, $2, $3, $4, 'MATERIAL_UPLOADED', $5)`,
      [
        ins.id,
        courseId,
        spec.modules[0].module_group,
        spec.modules[0].topics[0],
        `Uploaded complete module syllabus and PDF/PPT/Video/Code materials for ${spec.title} (starting with "${firstMatTitle}").`,
      ]
    );
  }

  // ---------- 3. EXACT NAMED STUDENTS & ENROLLMENTS ----------
  const cohorts: Array<{ code: 'JAVA101' | 'WEB101' | 'ML101' | 'DS101'; dept: string; prefix: string; names: string[] }> = [
    {
      code: 'JAVA101',
      dept: 'CSE',
      prefix: 'JAVA26',
      names: ['Deepak', 'Rishik', 'Nani', 'Rahul', 'Harish', 'Pranavu', 'Akshitha', 'Shivatmika', 'Sneha', 'Varsha'],
    },
    {
      code: 'WEB101',
      dept: 'IT',
      prefix: 'WEB26',
      names: ['Ramya', 'Isha', 'Shivani', 'Gopika', 'Rohit', 'Manoj'],
    },
    {
      code: 'ML101',
      dept: 'AIML',
      prefix: 'ML26',
      // Exact 4 names supplied by user (note: user wrote "5 students abhinav shyam ananya ashwini")
      names: ['Abhinav', 'Shyam', 'Ananya', 'Ashwini'],
    },
    {
      code: 'DS101',
      dept: 'AIML',
      prefix: 'DS26',
      names: ['Mohit', 'Ajay', 'Aditi', 'Navya', 'Vishal', 'Dhruv', 'Avinash', 'Suresh'],
    },
  ];

  const studentsByCourse: Record<string, Array<{ id: number; name: string; email: string }>> = {};
  let phoneCounter = 1001;

  for (const cohort of cohorts) {
    studentsByCourse[cohort.code] = [];
    for (let i = 0; i < cohort.names.length; i++) {
      const name = cohort.names[i];
      const email = makeEmail(name);
      const roll = `${cohort.prefix}-${String(i + 1).padStart(3, '0')}`;
      const phone = `+91 98481 ${String(phoneCounter++).padStart(5, '0')}`;
      const uRes = await query<{ id: number }>(
        `INSERT INTO users (full_name, email, password_hash, role, department, roll_number, phone, is_active)
         VALUES ($1, $2, $3, 'STUDENT', $4, $5, $6, TRUE)
         RETURNING id`,
        [name, email, studentPass, cohort.dept, roll, phone]
      );
      const studentId = Number(uRes.rows[0].id);

      await query(
        `INSERT INTO enrollments (course_id, student_id, status, reviewed_by, reviewed_at)
         VALUES ($1, $2, 'APPROVED', $3, NOW())`,
        [courseIds[cohort.code], studentId, adminId]
      );
      studentsByCourse[cohort.code].push({ id: studentId, name, email });
    }
  }

  // ---------- 4. SEED QUESTIONS, ASSESSMENTS, TOPIC PROGRESS & ATTEMPTS ----------
  const questionIdsByCourse: Record<string, number[]> = {};

  for (const spec of COURSE_CATALOG_DATA) {
    const code = spec.code;
    const courseId = courseIds[code];
    const ins = instructorMap[spec.instructorKey];
    const qs = QUESTION_BANK[code];
    questionIdsByCourse[code] = [];

    for (const q of qs) {
      const status = q.status || 'APPROVED';
      const qRes = await query<{ id: number }>(
        `INSERT INTO questions
           (course_id, created_by, approved_by, topic, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, marks, is_ai_generated, ai_provider, status, approved_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 2, $13, $14, $15, $16)
         RETURNING id`,
        [
          courseId,
          ins.id,
          status === 'APPROVED' ? ins.id : null,
          q.topic,
          q.difficulty,
          q.question,
          q.options[0],
          q.options[1],
          q.options[2],
          q.options[3],
          q.correct,
          q.explanation,
          Boolean(q.isAi),
          q.isAi ? 'builtin-nlp' : 'manual',
          status,
          status === 'APPROVED' ? new Date() : null,
        ]
      );
      if (status === 'APPROVED') {
        questionIdsByCourse[code].push(Number(qRes.rows[0].id));
      }
    }

    const approvedIds = questionIdsByCourse[code];
    const half = Math.ceil(approvedIds.length / 2);

    // Assessment 1 (Modules 1-5)
    const a1Res = await query<{ id: number }>(
      `INSERT INTO assessments (course_id, created_by, title, description, duration_minutes, passing_marks_pct, is_published, results_released, start_date, end_date, due_date)
       VALUES ($1, $2, $3, $4, 25, 50, TRUE, TRUE, NOW() - INTERVAL '14 days', NOW() + INTERVAL '30 days', NOW() + INTERVAL '30 days')
       RETURNING id`,
      [
        courseId,
        ins.id,
        `${spec.title} — Module Assessment 1`,
        `Evaluates core foundational modules of ${spec.title}.`,
      ]
    );
    const a1Id = Number(a1Res.rows[0].id);
    for (let i = 0; i < half; i++) {
      await query(
        `INSERT INTO assessment_questions (assessment_id, question_id, question_order, marks) VALUES ($1, $2, $3, 2)`,
        [a1Id, approvedIds[i], i]
      );
    }
    await recalculateAssessmentTotalMarks(a1Id);

    // Assessment 2 (Advanced Modules)
    const a2Res = await query<{ id: number }>(
      `INSERT INTO assessments (course_id, created_by, title, description, duration_minutes, passing_marks_pct, is_published, results_released, start_date, end_date, due_date)
       VALUES ($1, $2, $3, $4, 30, 50, TRUE, TRUE, NOW() - INTERVAL '5 days', NOW() + INTERVAL '45 days', NOW() + INTERVAL '45 days')
       RETURNING id`,
      [
        courseId,
        ins.id,
        `${spec.title} — Module Assessment 2`,
        `Evaluates intermediate and advanced modules of ${spec.title}.`,
      ]
    );
    const a2Id = Number(a2Res.rows[0].id);
    for (let i = half; i < approvedIds.length; i++) {
      await query(
        `INSERT INTO assessment_questions (assessment_id, question_id, question_order, marks) VALUES ($1, $2, $3, 2)`,
        [a2Id, approvedIds[i], i - half]
      );
    }
    await recalculateAssessmentTotalMarks(a2Id);

    // Seed realistic topic completions & assessment attempts for every student in this course
    const cohortStudents = studentsByCourse[code];
    const allTopicIds = Object.values(topicIdsByCourse[code]);
    const qLookup = await query<{ id: number; correct_option: string; marks: number }>(
      `SELECT aq.question_id AS id, q.correct_option, aq.marks
       FROM assessment_questions aq JOIN questions q ON q.id = aq.question_id
       WHERE aq.assessment_id = $1 ORDER BY aq.question_order ASC`,
      [a1Id]
    );
    const a1Questions = qLookup.rows;
    const qLookup2 = await query<{ id: number; correct_option: string; marks: number }>(
      `SELECT aq.question_id AS id, q.correct_option, aq.marks
       FROM assessment_questions aq JOIN questions q ON q.id = aq.question_id
       WHERE aq.assessment_id = $1 ORDER BY aq.question_order ASC`,
      [a2Id]
    );
    const a2Questions = qLookup2.rows;

    for (let sIdx = 0; sIdx < cohortStudents.length; sIdx++) {
      const stu = cohortStudents[sIdx];
      // Deterministic varied progress ratio (between 20% and 95%)
      const progressRatio = [0.88, 0.72, 0.45, 0.65, 0.92, 0.55, 0.35, 0.78, 0.60, 0.82][sIdx % 10];
      const completedCount = Math.max(1, Math.round(allTopicIds.length * progressRatio));
      const inProgressCount = Math.min(2, Math.max(0, allTopicIds.length - completedCount));

      for (let tIdx = 0; tIdx < completedCount; tIdx++) {
        const tid = allTopicIds[tIdx];
        await query(
          `INSERT INTO material_views (student_id, material_id)
           SELECT $1, m.id FROM learning_materials m WHERE m.topic_id = $2 AND m.is_published = TRUE
           ON CONFLICT DO NOTHING`,
          [stu.id, tid]
        );
        await query(
          `INSERT INTO topic_completions (student_id, topic_id, status) VALUES ($1, $2, 'COMPLETED') ON CONFLICT DO NOTHING`,
          [stu.id, tid]
        );
      }
      for (let tIdx = completedCount; tIdx < completedCount + inProgressCount; tIdx++) {
        const tid = allTopicIds[tIdx];
        await query(
          `INSERT INTO material_views (student_id, material_id)
           SELECT $1, m.id FROM learning_materials m WHERE m.topic_id = $2 AND m.is_published = TRUE
           ORDER BY m.id ASC LIMIT 1
           ON CONFLICT DO NOTHING`,
          [stu.id, tid]
        );
        await query(
          `INSERT INTO topic_completions (student_id, topic_id, status) VALUES ($1, $2, 'IN_PROGRESS') ON CONFLICT DO NOTHING`,
          [stu.id, tid]
        );
      }

      // Helper to insert a graded attempt (some students intentionally <50% so recommendations appear!)
      const insertAttempt = async (
        assessmentId: number,
        questionsList: Array<{ id: number; correct_option: string; marks: number }>,
        targetCorrectCount: number,
        daysAgo: number
      ) => {
        let earned = 0;
        let total = 0;
        for (const qq of questionsList) total += Number(qq.marks);
        const attRes = await query<{ id: number }>(
          `INSERT INTO assessment_attempts (assessment_id, student_id, status, started_at, expires_at, submitted_at, score_obtained, total_marks, percentage, passed)
           VALUES ($1, $2, 'SUBMITTED', NOW() - ($3::int * INTERVAL '1 day') - INTERVAL '18 minutes', NOW() - ($3::int * INTERVAL '1 day') + INTERVAL '7 minutes', NOW() - ($3::int * INTERVAL '1 day'), 0, $4, 0, FALSE)
           RETURNING id`,
          [assessmentId, stu.id, daysAgo, total]
        );
        const attId = Number(attRes.rows[0].id);
        const wrongOpts = ['A', 'B', 'C', 'D'];
        for (let k = 0; k < questionsList.length; k++) {
          const qq = questionsList[k];
          const isCorrect = k < targetCorrectCount;
          const selected = isCorrect
            ? qq.correct_option
            : wrongOpts.find((o) => o !== qq.correct_option) || 'A';
          const awarded = isCorrect ? Number(qq.marks) : 0;
          earned += awarded;
          await query(
            `INSERT INTO attempt_answers (attempt_id, question_id, selected_option, is_correct, marks_awarded)
             VALUES ($1, $2, $3, $4, $5)`,
            [attId, qq.id, selected, isCorrect, awarded]
          );
        }
        const pct = total > 0 ? Math.round((earned / total) * 10000) / 100 : 0;
        await query(
          `UPDATE assessment_attempts SET score_obtained = $2, percentage = $3, passed = $4 WHERE id = $1`,
          [attId, earned, pct, pct >= 50]
        );
      };

      // Every student attempts Assessment 1; varying accuracy so dashboard has Excelling, On Track, and Struggling
      const a1Target = Math.max(
        1,
        Math.min(a1Questions.length, Math.round(a1Questions.length * (sIdx % 4 === 2 ? 0.35 : progressRatio)))
      );
      await insertAttempt(a1Id, a1Questions, a1Target, 10 - (sIdx % 5));

      // Top/mid students also attempt Assessment 2; others remain pending for demo
      if (sIdx % 3 !== 2) {
        const a2Target = Math.max(
          1,
          Math.min(a2Questions.length, Math.round(a2Questions.length * (sIdx % 5 === 1 ? 0.4 : Math.min(1, progressRatio + 0.08))))
        );
        await insertAttempt(a2Id, a2Questions, a2Target, 4 - (sIdx % 3));
      }

      await refreshStudentRecommendations(stu.id);
    }

    // Notify instructor of enrolled cohort
    await query(
      `INSERT INTO notifications (user_id, type, title, message, link)
       VALUES ($1, 'STUDENT_ENROLLED', $2, $3, '/instructor/courses')`,
      [
        ins.id,
        `${spec.title}: ${cohortStudents.length} Students Enrolled`,
        `${cohortStudents.length} students are approved and active in ${spec.code} (${spec.title}).`,
      ]
    );
  }

  // Welcome notifications for Admin & sample students
  await query(
    `INSERT INTO notifications (user_id, type, title, message, link)
     VALUES ($1, 'SYSTEM', 'Platform Initialized', 'Dr. Samatha Reddy: 2 instructors, 4 courses, 28 students, and complete module materials are ready.', '/admin/courses')`,
    [adminId]
  );

  for (const stu of studentsByCourse['JAVA101'].slice(0, 3)) {
    await query(
      `INSERT INTO notifications (user_id, type, title, message, link)
       VALUES ($1, 'NEW_MATERIAL', 'Java Programming Materials Ready', 'Prof. Arjun published PDFs, PPTs, code files, and YouTube links for all 10 Java modules.', '/student/materials')`,
      [stu.id]
    );
  }

  console.log('[Seed] Clean dataset seeded successfully!');
  console.log('  Admin:       Dr. Samatha Reddy (admin@edupulse.edu / Admin@123)');
  console.log('  Instructor:  Prof. Arjun — CSE (arjun@edupulse.edu / Instructor@123) -> JAVA101, WEB101');
  console.log('  Instructor:  Dr. Geeta — ML (geeta@edupulse.edu / Instructor@123) -> ML101, DS101');
  console.log('  Students:    JAVA101 (10), WEB101 (6), ML101 (4), DS101 (8) | Password: Student@123');
}

if (require.main === module) {
  const force = process.argv.includes('--force');
  initDatabase()
    .then(() => seedDatabase(force))
    .then(async () => {
      await closeDatabase();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[Seed] Failed:', err);
      await closeDatabase();
      process.exit(1);
    });
}
