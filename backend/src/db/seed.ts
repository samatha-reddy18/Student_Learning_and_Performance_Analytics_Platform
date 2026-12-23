import bcrypt from 'bcryptjs';
import { query, initDatabase, closeDatabase } from '../config/db';
import { runMigrations } from './migrate';
import { recalculateAssessmentTotalMarks } from '../services/gradingService';
import { refreshStudentRecommendations } from '../services/recommendationService';

export async function seedDatabase(force = false): Promise<void> {
  await runMigrations();

  const existing = await query<{ cnt: string }>('SELECT COUNT(*) AS cnt FROM users');
  if (!force && Number(existing.rows[0]?.cnt || 0) > 0) {
    console.log('[Seed] Database already contains data. Skipping seed.');
    return;
  }

  console.log('[Seed] Populating fictional demonstration dataset...');

  const adminPass = await bcrypt.hash('Admin@123', 10);
  const instructorPass = await bcrypt.hash('Instructor@123', 10);
  const studentPass = await bcrypt.hash('Student@123', 10);

  // ---------- 1. USERS ----------
  const usersToCreate = [
    { name: 'Dr. Kavita Rao', email: 'admin@edupulse.edu', hash: adminPass, role: 'ADMIN', dept: 'Academic Administration', roll: 'ADM-001' },
    { name: 'Prof. Arjun Mehta', email: 'arjun.mehta@edupulse.edu', hash: instructorPass, role: 'INSTRUCTOR', dept: 'Computer Science', roll: 'INS-101' },
    { name: 'Dr. Priya Nair', email: 'priya.nair@edupulse.edu', hash: instructorPass, role: 'INSTRUCTOR', dept: 'Data Science & AI', roll: 'INS-102' },
    { name: 'Rohan Sharma', email: 'rohan.sharma@edupulse.edu', hash: studentPass, role: 'STUDENT', dept: 'Computer Science', roll: 'CS2024-001' },
    { name: 'Ananya Patel', email: 'ananya.patel@edupulse.edu', hash: studentPass, role: 'STUDENT', dept: 'Computer Science', roll: 'CS2024-002' },
    { name: 'Vikram Singh', email: 'vikram.singh@edupulse.edu', hash: studentPass, role: 'STUDENT', dept: 'Information Technology', roll: 'IT2024-003' },
    { name: 'Sneha Reddy', email: 'sneha.reddy@edupulse.edu', hash: studentPass, role: 'STUDENT', dept: 'Computer Science', roll: 'CS2024-004' },
    { name: 'Karthik Iyer', email: 'karthik.iyer@edupulse.edu', hash: studentPass, role: 'STUDENT', dept: 'Data Science & AI', roll: 'DS2024-005' },
    { name: 'Meera Joshi', email: 'meera.joshi@edupulse.edu', hash: studentPass, role: 'STUDENT', dept: 'Data Science & AI', roll: 'DS2024-006' },
  ];

  const userIds: Record<string, number> = {};
  for (const u of usersToCreate) {
    const res = await query<{ id: number }>(
      `INSERT INTO users (full_name, email, password_hash, role, department, roll_number)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id`,
      [u.name, u.email, u.hash, u.role, u.dept, u.roll]
    );
    userIds[u.email] = Number(res.rows[0].id);
  }

  const arjunId = userIds['arjun.mehta@edupulse.edu'];
  const priyaId = userIds['priya.nair@edupulse.edu'];
  const rohanId = userIds['rohan.sharma@edupulse.edu'];
  const ananyaId = userIds['ananya.patel@edupulse.edu'];
  const vikramId = userIds['vikram.singh@edupulse.edu'];
  const snehaId = userIds['sneha.reddy@edupulse.edu'];
  const karthikId = userIds['karthik.iyer@edupulse.edu'];
  const meeraId = userIds['meera.joshi@edupulse.edu'];

  // ---------- 2. COURSES ----------
  const coursesData = [
    {
      code: 'CS301',
      title: 'Data Structures & Algorithms',
      description: 'Core algorithmic techniques including trees, graphs, sorting, hashing, and complexity analysis.',
      category: 'Computer Science',
      instructor_id: arjunId,
    },
    {
      code: 'CS305',
      title: 'Database Management Systems',
      description: 'Relational modeling, SQL querying, normalization (1NF–BCNF), indexing, and ACID transactions.',
      category: 'Computer Science',
      instructor_id: arjunId,
    },
    {
      code: 'DS401',
      title: 'Machine Learning Fundamentals',
      description: 'Supervised and unsupervised learning, regularization, model evaluation metrics, and optimization.',
      category: 'Data Science & AI',
      instructor_id: priyaId,
    },
    {
      code: 'CS310',
      title: 'Modern Web Engineering',
      description: 'REST APIs, authentication, JWT security, React architecture, and responsive web deployment.',
      category: 'Software Engineering',
      instructor_id: priyaId,
    },
  ];

  const courseIds: Record<string, number> = {};
  for (const c of coursesData) {
    const res = await query<{ id: number }>(
      `INSERT INTO courses (code, title, description, category, instructor_id)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (code) DO UPDATE SET title = EXCLUDED.title
       RETURNING id`,
      [c.code, c.title, c.description, c.category, c.instructor_id]
    );
    courseIds[c.code] = Number(res.rows[0].id);
  }

  // ---------- 3. ENROLLMENTS (Intentionally partial to verify enrolled-only rule) ----------
  const enrollments: Array<[string, number]> = [
    // Rohan: CS301, CS305, DS401 (NOT enrolled in CS310!)
    ['CS301', rohanId],
    ['CS305', rohanId],
    ['DS401', rohanId],
    // Ananya: all 4 courses
    ['CS301', ananyaId],
    ['CS305', ananyaId],
    ['DS401', ananyaId],
    ['CS310', ananyaId],
    // Vikram: CS301, CS305
    ['CS301', vikramId],
    ['CS305', vikramId],
    // Sneha: CS301, CS310
    ['CS301', snehaId],
    ['CS310', snehaId],
    // Karthik: DS401, CS310
    ['DS401', karthikId],
    ['CS310', karthikId],
    // Meera: CS305, DS401, CS310
    ['CS305', meeraId],
    ['DS401', meeraId],
    ['CS310', meeraId],
  ];

  for (const [code, studentId] of enrollments) {
    await query(
      `INSERT INTO enrollments (course_id, student_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [courseIds[code], studentId]
    );
  }

  // ---------- 4. LEARNING MATERIALS (Rich text ready for AI MCQ Generation!) ----------
  const materialsData = [
    {
      course: 'CS301', uploader: arjunId, topic: 'Trees & BST', type: 'NOTES',
      title: 'Binary Search Trees & Balanced Trees Guide',
      desc: 'In-depth lecture notes covering BST properties, AVL rotations, and logarithmic search complexity.',
      content: `Binary Search Tree: A hierarchical node-based data structure where every left child contains values smaller than its parent and every right child contains larger values.
AVL Tree: A self-balancing binary search tree that guarantees height remains O(log n) using single and double rotations whenever balance factor exceeds 1.
Inorder Traversal: A depth-first traversal strategy that visits the left subtree, root node, and right subtree to output BST keys in sorted ascending order.
Heap: A complete binary tree that satisfies the heap-order property and supports O(log n) insertion and extraction of the minimum or maximum element.`,
    },
    {
      course: 'CS301', uploader: arjunId, topic: 'Graph Algorithms', type: 'NOTES',
      title: 'Graph Traversal & Shortest Paths (BFS, DFS, Dijkstra)',
      desc: 'Comprehensive study notes on adjacency lists, breadth-first search, depth-first search, and Dijkstra algorithm.',
      content: `Breadth-First Search: A graph traversal algorithm that uses a FIFO queue to explore vertices level by level and finds shortest paths in unweighted graphs.
Depth-First Search: A graph traversal algorithm that uses a stack or recursion to explore as far as possible along each branch before backtracking.
Dijkstra Algorithm: A greedy shortest-path algorithm that computes minimum distances from a source vertex in weighted graphs with non-negative edge weights.
Topological Sort: A linear ordering of vertices in a Directed Acyclic Graph (DAG) such that every directed edge u to v places u before v.`,
    },
    {
      course: 'CS301', uploader: arjunId, topic: 'Sorting & Searching', type: 'TEXT',
      title: 'Sorting Complexity & Divide-and-Conquer Notes',
      desc: 'Time and space complexity comparison for Merge Sort, Quick Sort, and Binary Search.',
      content: `Merge Sort: A stable divide-and-conquer sorting algorithm that consistently runs in O(n log n) time across best, average, and worst cases using O(n) auxiliary space.
Quicksort: An in-place partitioning sort with O(n log n) average performance that degrades to O(n squared) when poor pivot choices produce unbalanced partitions.
Binary Search: A logarithmic search algorithm requiring sorted input that halves the search interval at each comparison step.`,
    },
    {
      course: 'CS305', uploader: arjunId, topic: 'Normalization', type: 'NOTES',
      title: 'Relational Normalization: 1NF to BCNF',
      desc: 'Step-by-step decomposition examples eliminating partial and transitive dependencies.',
      content: `First Normal Form: A relational schema constraint requiring all column values to be atomic with no repeating groups or nested arrays.
Second Normal Form: A normalization level requiring 1NF compliance and eliminating partial dependencies on composite primary keys.
Third Normal Form: A normalization form requiring 2NF compliance and removing transitive dependencies where non-key attributes depend on other non-key attributes.
BCNF: A stricter variant of Third Normal Form ensuring every non-trivial functional dependency has a superkey as its determinant.`,
    },
    {
      course: 'CS305', uploader: arjunId, topic: 'Transactions & ACID', type: 'NOTES',
      title: 'ACID Properties & Concurrency Control',
      desc: 'Guarantees of database transactions, isolation levels, locks, and crash recovery.',
      content: `Atomicity: A transaction property guaranteeing that either all operations in a transaction succeed together or none take effect upon rollback.
Consistency: A database invariant ensuring every committed transaction transitions the database from one valid state to another honoring all constraints.
Isolation: A concurrency guarantee preventing concurrent transactions from observing each other's intermediate uncommitted modifications.
Durability: A recovery property ensuring committed transaction updates persist permanently even after sudden power failure or crashes.`,
    },
    {
      course: 'CS305', uploader: arjunId, topic: 'SQL Indexing', type: 'TEXT',
      title: 'Query Optimization & B-Tree Indexing',
      desc: 'How PostgreSQL executes joins, scans, and B-Tree index lookups efficiently.',
      content: `B-Tree Index: A balanced sorted tree structure that accelerates equality lookups, range predicates, and ORDER BY clauses in relational databases.
Query Planner: The database engine component responsible for choosing the lowest-cost execution plan including sequential scans versus index scans.
Covering Index: A composite index containing all columns referenced by a query so the engine can answer requests using an index-only scan.`,
    },
    {
      course: 'DS401', uploader: priyaId, topic: 'Supervised Learning', type: 'NOTES',
      title: 'Regression, Classification & Regularization',
      desc: 'Core supervised ML algorithms and techniques to manage the bias-variance tradeoff.',
      content: `Linear Regression: A parametric supervised model that predicts continuous numerical targets by fitting a linear relationship minimizing mean squared error.
Overfitting: A modeling failure where an algorithm memorizes training noise, achieving high training accuracy but poor generalization on unseen test data.
Ridge Regularization: An L2 penalty technique that shrinks large model weights toward zero to lower variance and prevent overfitting.
Random Forest: An ensemble learning method that aggregates multiple decision trees trained on bootstrapped subsets to improve generalization.`,
    },
    {
      course: 'DS401', uploader: priyaId, topic: 'Model Evaluation', type: 'NOTES',
      title: 'Precision, Recall, F1-Score & ROC-AUC',
      desc: 'Choosing appropriate metrics for imbalanced classification and cross-validation.',
      content: `Precision: The ratio of true positive predictions to all predicted positives, measuring how reliable positive alerts are.
Recall: The ratio of true positive predictions to all actual positive instances, measuring sensitivity to catching positive cases.
F1-Score: The harmonic mean of precision and recall used to evaluate classifiers fairly under heavy class imbalance.
Cross-Validation: A resampling procedure dividing data into k folds to estimate out-of-sample model performance more reliably.`,
    },
    {
      course: 'CS310', uploader: priyaId, topic: 'REST APIs & Auth', type: 'NOTES',
      title: 'Designing Secure RESTful APIs with JWT',
      desc: 'HTTP semantics, status codes, stateless authentication, and RBAC best practices.',
      content: `JWT Authentication: A stateless token mechanism using signed JSON payloads to verify user identity and role claims on every API request.
Role-Based Access Control: An authorization model that grants permissions strictly according to assigned user roles such as Admin, Instructor, and Student.
Idempotency: An API property ensuring repeated identical PUT or DELETE calls yield the exact same resulting server state as a single call.
bcrypt Hashing: A slow adaptive salted cryptographic hashing algorithm designed to protect stored passwords against brute-force attacks.`,
    },
    {
      course: 'CS310', uploader: priyaId, topic: 'React Fundamentals', type: 'LINK',
      title: 'Official React Hooks & State Architecture Reference',
      desc: 'Curated external reading link covering useEffect, context, and controlled forms.',
      content: `React Hooks: Composable functions like useState and useEffect allowing functional components to manage local state and synchronize with external systems.
Context API: A built-in React pattern for sharing authentication state, theme settings, and notifications across nested component trees without prop drilling.`,
      url: 'https://react.dev/reference/react',
    },
  ];

  const materialIds: Record<string, number> = {};
  for (const m of materialsData) {
    const res = await query<{ id: number }>(
      `INSERT INTO learning_materials
         (course_id, uploaded_by, title, topic, description, material_type, external_url, content_text)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id`,
      [courseIds[m.course], m.uploader, m.title, m.topic, m.desc, m.type, m.url || null, m.content]
    );
    materialIds[`${m.course}:${m.topic}`] = Number(res.rows[0].id);
  }

  // ---------- 5. QUESTIONS (Mix of Approved + Pending Review AI Questions) ----------
  const questionsSeed: Array<{
    key: string; course: string; topic: string; difficulty: 'EASY' | 'MEDIUM' | 'HARD';
    text: string; a: string; b: string; c: string; d: string; correct: 'A' | 'B' | 'C' | 'D';
    exp: string; marks: number; ai: boolean; provider: string; status: 'APPROVED' | 'PENDING_REVIEW'; creator: number;
  }> = [
    // CS301 - Trees & BST
    { key: 'cs301_q1', course: 'CS301', topic: 'Trees & BST', difficulty: 'EASY', marks: 2, ai: false, provider: 'manual', status: 'APPROVED', creator: arjunId,
      text: 'Which traversal of a Binary Search Tree (BST) visits all node keys in sorted ascending order?',
      a: 'Preorder traversal', b: 'Inorder traversal', c: 'Postorder traversal', d: 'Level-order traversal', correct: 'B',
      exp: 'Inorder traversal visits left subtree, current root, then right subtree, producing sorted order in a BST.' },
    { key: 'cs301_q2', course: 'CS301', topic: 'Trees & BST', difficulty: 'MEDIUM', marks: 2, ai: true, provider: 'gemini', status: 'APPROVED', creator: arjunId,
      text: 'What is the worst-case time complexity of searching for a key inside a balanced AVL Tree with n nodes?',
      a: 'O(1)', b: 'O(log n)', c: 'O(n)', d: 'O(n log n)', correct: 'B',
      exp: 'AVL trees maintain a strict balance factor in {-1, 0, 1}, bounding tree height to O(log n).' },
    { key: 'cs301_q3', course: 'CS301', topic: 'Trees & BST', difficulty: 'HARD', marks: 2, ai: true, provider: 'builtin-nlp', status: 'APPROVED', creator: arjunId,
      text: 'Which rotation restores balance when a node is inserted into the right subtree of the left child of an unbalanced AVL node?',
      a: 'Single Left (RR) rotation', b: 'Single Right (LL) rotation', c: 'Left-Right (LR) double rotation', d: 'No rotation is required', correct: 'C',
      exp: 'The LR imbalance requires a left rotation on the left child followed by a right rotation on the unbalanced ancestor.' },
    // CS301 - Graph Algorithms
    { key: 'cs301_q4', course: 'CS301', topic: 'Graph Algorithms', difficulty: 'EASY', marks: 2, ai: false, provider: 'manual', status: 'APPROVED', creator: arjunId,
      text: 'Which auxiliary data structure powers Breadth-First Search (BFS) traversal?',
      a: 'Stack (LIFO)', b: 'Queue (FIFO)', c: 'Max Heap', d: 'Binary Search Tree', correct: 'B',
      exp: 'BFS explores neighbors level by level using a FIFO queue.' },
    { key: 'cs301_q5', course: 'CS301', topic: 'Graph Algorithms', difficulty: 'MEDIUM', marks: 2, ai: true, provider: 'builtin-nlp', status: 'APPROVED', creator: arjunId,
      text: 'Which graph condition must hold for Dijkstra’s shortest-path algorithm to produce guaranteed optimal results?',
      a: 'Graph must be unweighted', b: 'Graph must be a tree', c: 'All edge weights must be non-negative', d: 'Graph must contain cycles', correct: 'C',
      exp: 'Dijkstra’s greedy relaxation assumes adding an edge never decreases path length, requiring non-negative weights.' },
    { key: 'cs301_q6', course: 'CS301', topic: 'Graph Algorithms', difficulty: 'MEDIUM', marks: 2, ai: true, provider: 'builtin-nlp', status: 'APPROVED', creator: arjunId,
      text: 'Topological sorting is ONLY defined for which class of graphs?',
      a: 'Undirected connected graphs', b: 'Directed Acyclic Graphs (DAGs)', c: 'Complete bipartite graphs', d: 'Weighted cyclic graphs', correct: 'B',
      exp: 'Cycles create circular dependencies, making linear topological ordering impossible.' },
    // CS301 - Sorting & Searching
    { key: 'cs301_q7', course: 'CS301', topic: 'Sorting & Searching', difficulty: 'EASY', marks: 2, ai: false, provider: 'manual', status: 'APPROVED', creator: arjunId,
      text: 'Which sorting algorithm guarantees O(n log n) worst-case time complexity and stability?',
      a: 'Bubble Sort', b: 'Insertion Sort', c: 'Merge Sort', d: 'Naive Quicksort', correct: 'C',
      exp: 'Merge Sort always splits input in half and merges stably in O(n log n) time.' },
    { key: 'cs301_q8', course: 'CS301', topic: 'Sorting & Searching', difficulty: 'MEDIUM', marks: 2, ai: true, provider: 'builtin-nlp', status: 'APPROVED', creator: arjunId,
      text: 'What causes Quicksort to degrade to O(n²) worst-case runtime?',
      a: 'Duplicate keys in a hash map', b: 'Repeatedly choosing extreme pivots yielding unbalanced partitions', c: 'Using recursive calls instead of loops', d: 'Sorting floating-point numbers', correct: 'B',
      exp: 'Extreme pivots produce partitions of sizes 0 and n-1, turning recurrence into T(n) = T(n-1) + O(n).' },
    // Pending AI questions for Instructor Review Queue!
    { key: 'cs301_p1', course: 'CS301', topic: 'Graph Algorithms', difficulty: 'HARD', marks: 3, ai: true, provider: 'builtin-nlp', status: 'PENDING_REVIEW', creator: arjunId,
      text: 'When running DFS on a directed graph, what does encountering a back edge indicate?',
      a: 'The graph is strictly disconnected', b: 'The graph contains at least one directed cycle', c: 'All shortest paths are negative', d: 'The graph is bipartite', correct: 'B',
      exp: 'A back edge points from a vertex to an ancestor still on the recursion stack, proving a cycle exists.' },
    { key: 'cs301_p2', course: 'CS301', topic: 'Trees & BST', difficulty: 'MEDIUM', marks: 2, ai: true, provider: 'builtin-nlp', status: 'PENDING_REVIEW', creator: arjunId,
      text: 'What is the time complexity of extracting the minimum key from a binary Min-Heap of size n?',
      a: 'O(1)', b: 'O(log n)', c: 'O(n)', d: 'O(n log n)', correct: 'B',
      exp: 'Replacing the root with the last leaf and calling heapify-down takes O(log n) steps.' },

    // CS305 - Normalization
    { key: 'cs305_q1', course: 'CS305', topic: 'Normalization', difficulty: 'EASY', marks: 2, ai: false, provider: 'manual', status: 'APPROVED', creator: arjunId,
      text: 'Which normal form prohibits repeating groups and requires all attribute values to be atomic?',
      a: '1NF', b: '2NF', c: '3NF', d: 'BCNF', correct: 'A',
      exp: 'First Normal Form enforces atomicity of every cell value.' },
    { key: 'cs305_q2', course: 'CS305', topic: 'Normalization', difficulty: 'MEDIUM', marks: 2, ai: true, provider: 'builtin-nlp', status: 'APPROVED', creator: arjunId,
      text: 'Third Normal Form (3NF) removes which anomaly from a 2NF relation?',
      a: 'Primary key uniqueness', b: 'Transitive dependencies of non-key attributes', c: 'Foreign key joins', d: 'Column indexing', correct: 'B',
      exp: '3NF ensures non-prime attributes depend directly on candidate keys rather than through another non-prime attribute.' },
    // CS305 - Transactions & ACID
    { key: 'cs305_q3', course: 'CS305', topic: 'Transactions & ACID', difficulty: 'EASY', marks: 2, ai: false, provider: 'manual', status: 'APPROVED', creator: arjunId,
      text: 'Which ACID property guarantees that a transaction executes completely or not at all?',
      a: 'Atomicity', b: 'Consistency', c: 'Isolation', d: 'Durability', correct: 'A',
      exp: 'Atomicity treats a transaction as an indivisible unit of work.' },
    { key: 'cs305_q4', course: 'CS305', topic: 'Transactions & ACID', difficulty: 'MEDIUM', marks: 2, ai: true, provider: 'builtin-nlp', status: 'APPROVED', creator: arjunId,
      text: 'Which concurrency anomaly occurs when a transaction reads uncommitted changes that are later rolled back?',
      a: 'Dirty Read', b: 'Phantom Read', c: 'Starvation', d: 'Deadlock', correct: 'A',
      exp: 'A dirty read exposes invalid transient state from an aborted transaction.' },
    // CS305 - SQL Indexing
    { key: 'cs305_q5', course: 'CS305', topic: 'SQL Indexing', difficulty: 'MEDIUM', marks: 2, ai: false, provider: 'manual', status: 'APPROVED', creator: arjunId,
      text: 'Which index type is PostgreSQL’s default and supports equality, range queries, and ORDER BY?',
      a: 'Hash Index', b: 'B-Tree Index', c: 'GIN Index', d: 'BRIN Index', correct: 'B',
      exp: 'B-Tree indexes maintain sorted balanced keys suitable for equality and range scans.' },
    { key: 'cs305_q6', course: 'CS305', topic: 'SQL Indexing', difficulty: 'HARD', marks: 2, ai: true, provider: 'builtin-nlp', status: 'APPROVED', creator: arjunId,
      text: 'What is a key benefit of a covering index in SQL query execution?',
      a: 'It removes foreign key checks permanently', b: 'It allows index-only scans without fetching heap table pages', c: 'It encrypts row payloads automatically', d: 'It prevents write operations on the table', correct: 'B',
      exp: 'When all required columns reside in the index, PostgreSQL can satisfy queries directly from the index.' },
    { key: 'cs305_p1', course: 'CS305', topic: 'Normalization', difficulty: 'HARD', marks: 3, ai: true, provider: 'builtin-nlp', status: 'PENDING_REVIEW', creator: arjunId,
      text: 'How does Boyce-Codd Normal Form (BCNF) tighten Third Normal Form (3NF)?',
      a: 'It prohibits composite keys', b: 'It requires every non-trivial determinant to be a superkey', c: 'It allows transitive dependencies', d: 'It merges all tables into one relation', correct: 'B',
      exp: 'BCNF requires that for every functional dependency X -> Y, X must be a superkey.' },

    // DS401 - Supervised Learning
    { key: 'ds401_q1', course: 'DS401', topic: 'Supervised Learning', difficulty: 'EASY', marks: 2, ai: false, provider: 'manual', status: 'APPROVED', creator: priyaId,
      text: 'Which scenario most clearly signals overfitting in a supervised ML model?',
      a: '98% training accuracy and 61% validation accuracy', b: '70% training accuracy and 71% validation accuracy', c: '55% training accuracy and 56% validation accuracy', d: 'Slow data loading from disk', correct: 'A',
      exp: 'A large gap between high training performance and weak validation performance indicates memorization/overfitting.' },
    { key: 'ds401_q2', course: 'DS401', topic: 'Supervised Learning', difficulty: 'MEDIUM', marks: 2, ai: true, provider: 'builtin-nlp', status: 'APPROVED', creator: priyaId,
      text: 'How does L2 (Ridge) regularization reduce overfitting?',
      a: 'By deleting half the training dataset', b: 'By adding a squared-weight penalty to shrink large coefficients', c: 'By replacing validation sets with random guesses', d: 'By forcing all predictions to equal zero', correct: 'B',
      exp: 'Ridge adds lambda * ||w||^2 to the loss function, discouraging overly complex high-weight fits.' },
    // DS401 - Model Evaluation
    { key: 'ds401_q3', course: 'DS401', topic: 'Model Evaluation', difficulty: 'MEDIUM', marks: 2, ai: false, provider: 'manual', status: 'APPROVED', creator: priyaId,
      text: 'Which metric combines precision and recall via their harmonic mean?',
      a: 'Accuracy', b: 'Mean Squared Error', c: 'F1-Score', d: 'R-Squared', correct: 'C',
      exp: 'F1-Score = 2 * (Precision * Recall) / (Precision + Recall), ideal for imbalanced classes.' },
    { key: 'ds401_q4', course: 'DS401', topic: 'Model Evaluation', difficulty: 'EASY', marks: 2, ai: true, provider: 'builtin-nlp', status: 'APPROVED', creator: priyaId,
      text: 'Why is k-fold cross-validation preferred over a single train/test split for small datasets?',
      a: 'It removes the need for labels', b: 'It averages evaluation across k splits to reduce variance in performance estimates', c: 'It guarantees 100% accuracy', d: 'It speeds up matrix multiplication', correct: 'B',
      exp: 'Every sample serves in validation exactly once, giving a much more stable generalization estimate.' },

    // CS310 - REST APIs & Auth
    { key: 'cs310_q1', course: 'CS310', topic: 'REST APIs & Auth', difficulty: 'EASY', marks: 2, ai: false, provider: 'manual', status: 'APPROVED', creator: priyaId,
      text: 'Which HTTP status code properly represents a rejected duplicate assessment submission?',
      a: '200 OK', b: '401 Unauthorized', c: '404 Not Found', d: '409 Conflict', correct: 'D',
      exp: '409 Conflict signals that the request clashes with existing resource state.' },
    { key: 'cs310_q2', course: 'CS310', topic: 'REST APIs & Auth', difficulty: 'MEDIUM', marks: 2, ai: true, provider: 'builtin-nlp', status: 'APPROVED', creator: priyaId,
      text: 'Why should passwords be hashed with bcrypt instead of encrypted with Base64?',
      a: 'Base64 is trivial to decode; bcrypt is slow, salted, and one-way', b: 'Base64 uses too much CPU', c: 'bcrypt compresses passwords for URLs', d: 'Passwords must be stored in plaintext for auditing', correct: 'A',
      exp: 'Base64 is reversible encoding; bcrypt provides adaptive salted one-way password hashing.' },
    // CS310 - React Fundamentals
    { key: 'cs310_q3', course: 'CS310', topic: 'React Fundamentals', difficulty: 'EASY', marks: 2, ai: false, provider: 'manual', status: 'APPROVED', creator: priyaId,
      text: 'In React, what triggers a useEffect hook to execute again after mount?',
      a: 'Whenever CSS animations finish', b: 'Whenever a value in its dependency array changes', c: 'Whenever the browser zooms', d: 'Only when the backend restarts', correct: 'B',
      exp: 'React compares current and previous values in the dependency array on each render.' },
    { key: 'cs310_q4', course: 'CS310', topic: 'React Fundamentals', difficulty: 'MEDIUM', marks: 2, ai: true, provider: 'builtin-nlp', status: 'APPROVED', creator: priyaId,
      text: 'Which React mechanism shares authentication state cleanly across deeply nested routes without prop drilling?',
      a: 'Inline style objects', b: 'Context API (useContext)', c: 'HTML data attributes', d: 'document.write()', correct: 'B',
      exp: 'React Context broadcasts values like authenticated user session cleanly to descendant components.' },
  ];

  const qIds: Record<string, number> = {};
  for (const q of questionsSeed) {
    const matId = materialIds[`${q.course}:${q.topic}`] || null;
    const res = await query<{ id: number }>(
      `INSERT INTO questions
         (course_id, material_id, created_by, approved_by, topic, difficulty, question_text,
          option_a, option_b, option_c, option_d, correct_option, explanation, marks,
          is_ai_generated, ai_provider, status, approved_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
       RETURNING id`,
      [
        courseIds[q.course], matId, q.creator,
        q.status === 'APPROVED' ? q.creator : null,
        q.topic, q.difficulty, q.text,
        q.a, q.b, q.c, q.d, q.correct, q.exp, q.marks,
        q.ai, q.provider, q.status,
        q.status === 'APPROVED' ? new Date().toISOString() : null,
      ]
    );
    qIds[q.key] = Number(res.rows[0].id);
  }

  // ---------- 6. ASSESSMENTS ----------
  const assessmentsSeed = [
    {
      key: 'dsa_midterm',
      course: 'CS301',
      creator: arjunId,
      title: 'CS301 Midterm: Trees, Graphs & Sorting',
      description: 'Comprehensive midterm covering BST/AVL trees, BFS/DFS/Dijkstra, and sorting complexities.',
      duration: 20,
      passing: 50,
      published: true,
      released: true,
      questions: ['cs301_q1', 'cs301_q2', 'cs301_q3', 'cs301_q4', 'cs301_q5', 'cs301_q6', 'cs301_q7', 'cs301_q8'],
      dueOffsetDays: 7,
    },
    {
      key: 'dbms_quiz1',
      course: 'CS305',
      creator: arjunId,
      title: 'CS305 Quiz 1: Normalization & ACID',
      description: 'Evaluates functional dependencies, normal forms (1NF–3NF), transactions, and B-Tree indexing.',
      duration: 15,
      passing: 50,
      published: true,
      released: true,
      questions: ['cs305_q1', 'cs305_q2', 'cs305_q3', 'cs305_q4', 'cs305_q5', 'cs305_q6'],
      dueOffsetDays: 10,
    },
    {
      key: 'ml_live_exam',
      course: 'DS401',
      creator: priyaId,
      title: 'DS401 Live Assessment: ML Evaluation & Regularization',
      description: 'Live assessment with results currently withheld to demonstrate hidden correct answers before release.',
      duration: 12,
      passing: 50,
      published: true,
      released: false, // Answers intentionally hidden until instructor releases!
      questions: ['ds401_q1', 'ds401_q2', 'ds401_q3', 'ds401_q4'],
      dueOffsetDays: 5,
    },
    {
      key: 'web_quiz1',
      course: 'CS310',
      creator: priyaId,
      title: 'CS310 Assessment: REST APIs & React Hooks',
      description: 'Covers HTTP conflict handling, JWT security, bcrypt password hashing, and React state architecture.',
      duration: 10,
      passing: 50,
      published: true,
      released: true,
      questions: ['cs310_q1', 'cs310_q2', 'cs310_q3', 'cs310_q4'],
      dueOffsetDays: 14,
    },
  ];

  const assessmentIds: Record<string, number> = {};
  for (const a of assessmentsSeed) {
    const dueDate = new Date(Date.now() + a.dueOffsetDays * 24 * 60 * 60 * 1000).toISOString();
    const res = await query<{ id: number }>(
      `INSERT INTO assessments
         (course_id, created_by, title, description, duration_minutes, passing_marks_pct, is_published, results_released, due_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [courseIds[a.course], a.creator, a.title, a.description, a.duration, a.passing, a.published, a.released, dueDate]
    );
    const aId = Number(res.rows[0].id);
    assessmentIds[a.key] = aId;

    for (let i = 0; i < a.questions.length; i++) {
      await query(
        `INSERT INTO assessment_questions (assessment_id, question_id, question_order, marks)
         VALUES ($1, $2, $3, 2)`,
        [aId, qIds[a.questions[i]], i + 1]
      );
    }
    await recalculateAssessmentTotalMarks(aId);
  }

  // Helper to seed realistic historical graded attempts
  async function seedAttempt(
    assessmentKey: string,
    studentId: number,
    daysAgo: number,
    answersMap: Record<string, 'A' | 'B' | 'C' | 'D'>
  ) {
    const aId = assessmentIds[assessmentKey];
    const startedAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000 - 10 * 60 * 1000);
    const expiresAt = new Date(startedAt.getTime() + 20 * 60 * 1000);
    const submittedAt = new Date(startedAt.getTime() + 8 * 60 * 1000);

    const qRes = await query(
      `SELECT aq.question_id, aq.marks, q.correct_option
       FROM assessment_questions aq
       JOIN questions q ON q.id = aq.question_id
       WHERE aq.assessment_id = $1`,
      [aId]
    );

    const keyById = new Map<number, string>();
    for (const [k, id] of Object.entries(qIds)) {
      keyById.set(id, k);
    }

    let obtained = 0;
    let total = 0;
    const rowsToInsert: Array<[number, string | null, boolean, number]> = [];
    for (const row of qRes.rows) {
      const id = Number(row.question_id);
      const qKey = keyById.get(id) || '';
      const selected = answersMap[qKey] || null;
      const isCorrect = selected !== null && selected === row.correct_option;
      const marks = Number(row.marks || 2);
      total += marks;
      const awarded = isCorrect ? marks : 0;
      obtained += awarded;
      rowsToInsert.push([id, selected, isCorrect, awarded]);
    }

    const pct = total > 0 ? Math.round((obtained / total) * 10000) / 100 : 0;
    const passed = pct >= 50;

    const attRes = await query<{ id: number }>(
      `INSERT INTO assessment_attempts
         (assessment_id, student_id, status, started_at, expires_at, submitted_at, score_obtained, total_marks, percentage, passed)
       VALUES ($1, $2, 'SUBMITTED', $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (assessment_id, student_id) DO NOTHING
       RETURNING id`,
      [aId, studentId, startedAt.toISOString(), expiresAt.toISOString(), submittedAt.toISOString(), obtained, total, pct, passed]
    );
    if (attRes.rows.length === 0) return;
    const attId = Number(attRes.rows[0].id);

    for (const [qId, selected, isCorrect, awarded] of rowsToInsert) {
      await query(
        `INSERT INTO attempt_answers (attempt_id, question_id, selected_option, is_correct, marks_awarded, answered_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [attId, qId, selected, isCorrect, awarded, submittedAt.toISOString()]
      );
    }
  }

  // ---------- 7. COMPLETED ATTEMPTS ----------
  // Rohan: Strong in Trees & BST (100%), WEAK in Graph Algorithms (33.3% -> Recommendation!), Sorting (50%)
  await seedAttempt('dsa_midterm', rohanId, 6, {
    cs301_q1: 'B', cs301_q2: 'B', cs301_q3: 'C', // 3/3 Trees & BST
    cs301_q4: 'B', cs301_q5: 'A', cs301_q6: 'A', // 1/3 Graph Algorithms (33.3% < 50%!)
    cs301_q7: 'C', cs301_q8: 'A',                // 1/2 Sorting (50%)
  });
  // Rohan: WEAK in Normalization (0% -> Critical Recommendation!), Strong in ACID & Indexing
  await seedAttempt('dbms_quiz1', rohanId, 3, {
    cs305_q1: 'C', cs305_q2: 'D', // 0/2 Normalization (0% < 50%!)
    cs305_q3: 'A', cs305_q4: 'A', // 2/2 ACID (100%)
    cs305_q5: 'B', cs305_q6: 'B', // 2/2 Indexing (100%)
  });
  // NOTE: Rohan has NOT attempted 'ml_live_exam' (DS401) yet — great for live timer & hidden answers demo!

  // Ananya: High performer across all courses
  await seedAttempt('dsa_midterm', ananyaId, 5, {
    cs301_q1: 'B', cs301_q2: 'B', cs301_q3: 'C',
    cs301_q4: 'B', cs301_q5: 'C', cs301_q6: 'B',
    cs301_q7: 'C', cs301_q8: 'B',
  });
  await seedAttempt('dbms_quiz1', ananyaId, 2, {
    cs305_q1: 'A', cs305_q2: 'B',
    cs305_q3: 'A', cs305_q4: 'A',
    cs305_q5: 'B', cs305_q6: 'B',
  });
  await seedAttempt('web_quiz1', ananyaId, 1, {
    cs310_q1: 'D', cs310_q2: 'A', cs310_q3: 'B', cs310_q4: 'B',
  });

  // Vikram: Failed CS301 midterm (<50% in multiple topics), passed DBMS
  await seedAttempt('dsa_midterm', vikramId, 4, {
    cs301_q1: 'A', cs301_q2: 'B', cs301_q3: 'A', // 1/3 Trees
    cs301_q4: 'A', cs301_q5: 'A', cs301_q6: 'B', // 1/3 Graphs
    cs301_q7: 'A', cs301_q8: 'A',                // 0/2 Sorting
  });
  await seedAttempt('dbms_quiz1', vikramId, 2, {
    cs305_q1: 'A', cs305_q2: 'B',
    cs305_q3: 'A', cs305_q4: 'C',
    cs305_q5: 'B', cs305_q6: 'A',
  });

  // Sneha: Passed CS301 with weak Sorting, strong Web
  await seedAttempt('dsa_midterm', snehaId, 5, {
    cs301_q1: 'B', cs301_q2: 'B', cs301_q3: 'A',
    cs301_q4: 'B', cs301_q5: 'C', cs301_q6: 'B',
    cs301_q7: 'A', cs301_q8: 'A',
  });
  await seedAttempt('web_quiz1', snehaId, 2, {
    cs310_q1: 'D', cs310_q2: 'A', cs310_q3: 'B', cs310_q4: 'B',
  });

  // Karthik: Attempted ml_live_exam (results NOT released yet) + web_quiz1
  await seedAttempt('ml_live_exam', karthikId, 1, {
    ds401_q1: 'A', ds401_q2: 'A', ds401_q3: 'A', ds401_q4: 'B',
  });
  await seedAttempt('web_quiz1', karthikId, 3, {
    cs310_q1: 'D', cs310_q2: 'B', cs310_q3: 'A', cs310_q4: 'B',
  });

  // Meera: Strong DBMS, weak ML
  await seedAttempt('dbms_quiz1', meeraId, 4, {
    cs305_q1: 'A', cs305_q2: 'B',
    cs305_q3: 'A', cs305_q4: 'A',
    cs305_q5: 'B', cs305_q6: 'A',
  });
  await seedAttempt('ml_live_exam', meeraId, 2, {
    ds401_q1: 'B', ds401_q2: 'A', ds401_q3: 'A', ds401_q4: 'A',
  });

  // Refresh personalized recommendations strictly from actual database records for every student!
  for (const sid of [rohanId, ananyaId, vikramId, snehaId, karthikId, meeraId]) {
    await refreshStudentRecommendations(sid);
  }

  console.log('[Seed] Demonstration dataset seeded successfully!');
  console.log('[Seed] Test logins:');
  console.log('  Admin:      admin@edupulse.edu       / Admin@123');
  console.log('  Instructor: arjun.mehta@edupulse.edu / Instructor@123');
  console.log('  Instructor: priya.nair@edupulse.edu  / Instructor@123');
  console.log('  Student:    rohan.sharma@edupulse.edu / Student@123');
}

if (require.main === module) {
  initDatabase()
    .then(() => seedDatabase(false))
    .then(async () => {
      await closeDatabase();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[Seed] Error:', err);
      await closeDatabase();
      process.exit(1);
    });
}
