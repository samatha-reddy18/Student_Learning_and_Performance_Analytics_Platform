import { env } from '../config/env';

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type OptionKey = 'A' | 'B' | 'C' | 'D';

export interface GeneratedQuestion {
  topic: string;
  difficulty: Difficulty;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: OptionKey;
  explanation: string;
  marks: number;
  ai_provider: string;
}

export interface GenerateQuestionsInput {
  topic: string;
  difficulty: Difficulty;
  count: number;
  materialTitle?: string;
  materialContent?: string;
  courseTitle?: string;
}

export async function generateMcqQuestions(input: GenerateQuestionsInput): Promise<{
  provider: string;
  note: string;
  questions: GeneratedQuestion[];
}> {
  const safeCount = Math.min(Math.max(Math.floor(input.count || 3), 1), 15);
  const topic = (input.topic || input.materialTitle || 'General Concepts').trim();
  const difficulty: Difficulty = ['EASY', 'MEDIUM', 'HARD'].includes(input.difficulty)
    ? input.difficulty
    : 'MEDIUM';

  // 1. Try Google Gemini API if configured
  if (env.geminiApiKey) {
    try {
      const qs = await callGemini({ ...input, topic, difficulty, count: safeCount });
      if (qs.length > 0) {
        return {
          provider: 'gemini',
          note: `Generated using Google Gemini (${env.geminiModel}). Pending instructor review.`,
          questions: qs,
        };
      }
    } catch (err: any) {
      console.warn('[AI] Gemini API failed, falling back:', err?.message || err);
    }
  }

  // 2. Try OpenAI API if configured
  if (env.openaiApiKey) {
    try {
      const qs = await callOpenAI({ ...input, topic, difficulty, count: safeCount });
      if (qs.length > 0) {
        return {
          provider: 'openai',
          note: `Generated using OpenAI (${env.openaiModel}). Pending instructor review.`,
          questions: qs,
        };
      }
    } catch (err: any) {
      console.warn('[AI] OpenAI API failed, falling back:', err?.message || err);
    }
  }

  // 3. Built-in Intelligent NLP / Material-Aware Generator (Zero API key required!)
  const qs = generateWithBuiltinNlp({ ...input, topic, difficulty, count: safeCount });
  return {
    provider: 'builtin-nlp',
    note:
      'Generated using EduPulse built-in NLP concept extractor (no external API key required). Set GEMINI_API_KEY or OPENAI_API_KEY to use an external LLM.',
    questions: qs,
  };
}

function buildPrompt(input: GenerateQuestionsInput): string {
  const contextBlock = input.materialContent?.trim()
    ? `\nLearning Material ("${input.materialTitle || input.topic}"):\n"""\n${input.materialContent.slice(0, 8000)}\n"""\nBase the questions strictly on concepts in this learning material.`
    : `\nNo uploaded material provided; base questions on core academic concepts for topic "${input.topic}"${input.courseTitle ? ` in course "${input.courseTitle}"` : ''}.`;

  return `You are an expert university assessment author.
Generate exactly ${input.count} multiple-choice questions (MCQs) with difficulty "${input.difficulty}" for topic "${input.topic}".${contextBlock}

Return ONLY a valid JSON array (no markdown fences, no commentary) where each object has:
{
  "question_text": string,
  "option_a": string,
  "option_b": string,
  "option_c": string,
  "option_d": string,
  "correct_option": "A" | "B" | "C" | "D",
  "explanation": string
}`;
}

async function callGemini(input: GenerateQuestionsInput): Promise<GeneratedQuestion[]> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.geminiModel
  )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: buildPrompt(input) }] }],
      generationConfig: { temperature: 0.4, responseMimeType: 'application/json' },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}: ${await res.text()}`);
  }
  const data: any = await res.json();
  const text: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return normalizeQuestions(text, input, 'gemini');
}

async function callOpenAI(input: GenerateQuestionsInput): Promise<GeneratedQuestion[]> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.openaiApiKey}`,
    },
    body: JSON.stringify({
      model: env.openaiModel,
      temperature: 0.4,
      messages: [
        { role: 'system', content: 'Output strictly a valid JSON array of MCQ objects.' },
        { role: 'user', content: buildPrompt(input) },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenAI HTTP ${res.status}: ${await res.text()}`);
  }
  const data: any = await res.json();
  const text: string = data?.choices?.[0]?.message?.content || '';
  return normalizeQuestions(text, input, 'openai');
}

function normalizeQuestions(
  rawText: string,
  input: GenerateQuestionsInput,
  provider: string
): GeneratedQuestion[] {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned);
  const arr = Array.isArray(parsed) ? parsed : parsed?.questions || [];
  const marks = input.difficulty === 'HARD' ? 3 : input.difficulty === 'MEDIUM' ? 2 : 1;

  return arr
    .filter(
      (q: any) =>
        q &&
        typeof q.question_text === 'string' &&
        q.option_a &&
        q.option_b &&
        q.option_c &&
        q.option_d &&
        ['A', 'B', 'C', 'D'].includes(String(q.correct_option || '').toUpperCase())
    )
    .slice(0, input.count)
    .map((q: any) => ({
      topic: input.topic,
      difficulty: input.difficulty,
      question_text: String(q.question_text).trim(),
      option_a: String(q.option_a).trim(),
      option_b: String(q.option_b).trim(),
      option_c: String(q.option_c).trim(),
      option_d: String(q.option_d).trim(),
      correct_option: String(q.correct_option).toUpperCase() as OptionKey,
      explanation: String(q.explanation || `Correct option based on ${input.topic}.`).trim(),
      marks,
      ai_provider: provider,
    }));
}

// ---------- Built-in Intelligent NLP Concept Extractor & MCQ Bank ----------

interface ConceptEntry {
  term: string;
  definition: string;
  sourceSentence: string;
}

function extractConceptsFromMaterial(content: string): ConceptEntry[] {
  const entries: ConceptEntry[] = [];
  const sentences = content
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((s) => s.length >= 25 && s.length <= 260);

  const patterns = [
    /^([A-Z][A-Za-z0-9\s\-()\/]{2,42}?)\s+(?:is|are|refers to|means|represents|stores|uses|provides|enables|ensures|guarantees|maintains|computes)\s+(.{18,180})\.?$/i,
    /^([A-Z][A-Za-z0-9\s\-()\/]{2,42}?):\s+(.{18,180})\.?$/,
  ];

  const seenTerms = new Set<string>();

  for (const s of sentences) {
    for (const pat of patterns) {
      const m = s.match(pat);
      if (m) {
        const term = m[1].trim().replace(/^(the|a|an)\s+/i, '');
        const def = m[2].trim().replace(/\.$/, '');
        const key = term.toLowerCase();
        if (
          term.length >= 3 &&
          term.split(/\s+/).length <= 5 &&
          def.length >= 18 &&
          !seenTerms.has(key) &&
          !['this', 'that', 'these', 'those', 'it', 'they', 'we', 'you', 'note', 'example'].includes(key)
        ) {
          seenTerms.add(key);
          entries.push({ term, definition: def, sourceSentence: s });
          break;
        }
      }
    }
  }

  return entries;
}

function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (seed * 31 + i * 17 + 7) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickCorrectKey(options: string[], answer: string): OptionKey {
  const idx = options.indexOf(answer);
  const keys: OptionKey[] = ['A', 'B', 'C', 'D'];
  return keys[idx >= 0 && idx < 4 ? idx : 0];
}

function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function buildCuratedFallback(topic: string, difficulty: Difficulty, count: number): GeneratedQuestion[] {
  const lower = topic.toLowerCase();
  const marks = difficulty === 'HARD' ? 3 : difficulty === 'MEDIUM' ? 2 : 1;

  const banks: Array<{ keywords: string[]; questions: Omit<GeneratedQuestion, 'topic' | 'difficulty' | 'marks' | 'ai_provider'>[] }> = [
    {
      keywords: ['tree', 'bst', 'graph', 'stack', 'queue', 'array', 'linked', 'sort', 'search', 'algorithm', 'complexity', 'dsa', 'data structure'],
      questions: [
        {
          question_text: `In ${topic}, what is the average-case time complexity of searching for a key in a balanced Binary Search Tree (BST)?`,
          option_a: 'O(1)',
          option_b: 'O(log n)',
          option_c: 'O(n)',
          option_d: 'O(n log n)',
          correct_option: 'B',
          explanation: 'A balanced BST halves the search space at each comparison step, yielding O(log n) average search time.',
        },
        {
          question_text: `Which data structure is most commonly used to implement Breadth-First Search (BFS) traversal in ${topic}?`,
          option_a: 'Stack',
          option_b: 'Priority Queue',
          option_c: 'Queue (FIFO)',
          option_d: 'Hash Set only',
          correct_option: 'C',
          explanation: 'BFS explores nodes level by level, so a FIFO queue ensures vertices are visited in increasing order of distance.',
        },
        {
          question_text: `Why can Quicksort degrade to O(n²) worst-case time complexity when applied to certain inputs?`,
          option_a: 'It uses too much stack memory for arrays',
          option_b: 'Poor pivot selection creates highly unbalanced partitions',
          option_c: 'It cannot sort duplicate values',
          option_d: 'It compares every element twice unnecessarily',
          correct_option: 'B',
          explanation: 'Choosing consistently extreme pivots (such as smallest or largest in an already sorted array) produces partitions of size n-1 and 0.',
        },
        {
          question_text: `Which algorithm design paradigm divides a problem into independent subproblems, solves them recursively, and merges the solutions?`,
          option_a: 'Greedy Approach',
          option_b: 'Divide and Conquer',
          option_c: 'Backtracking',
          option_d: 'Branch and Bound',
          correct_option: 'B',
          explanation: 'Divide and Conquer (e.g., Merge Sort, Binary Search) splits into independent subproblems and combines their results.',
        },
        {
          question_text: `In a Hash Table, what technique resolves collisions by probing subsequent slots within the table array itself?`,
          option_a: 'Separate Chaining',
          option_b: 'Open Addressing',
          option_c: 'Double Recursion',
          option_d: 'Heapification',
          correct_option: 'B',
          explanation: 'Open addressing (linear, quadratic, double hashing) stores all entries inside the hash table array by probing for the next empty slot.',
        },
      ],
    },
    {
      keywords: ['sql', 'database', 'dbms', 'normal', 'acid', 'transaction', 'index', 'join', 'schema', 'key'],
      questions: [
        {
          question_text: `Which ACID property guarantees that a committed database transaction persists permanently even after a system crash?`,
          option_a: 'Atomicity',
          option_b: 'Consistency',
          option_c: 'Isolation',
          option_d: 'Durability',
          correct_option: 'D',
          explanation: 'Durability ensures committed changes survive power failures or crashes, typically via write-ahead logging (WAL).',
        },
        {
          question_text: `A relation is in Third Normal Form (3NF) if it is in 2NF and has no:`,
          option_a: 'Primary keys',
          option_b: 'Transitive dependencies of non-prime attributes on the candidate key',
          option_c: 'Foreign key constraints',
          option_d: 'Repeating rows',
          correct_option: 'B',
          explanation: '3NF eliminates transitive functional dependencies so non-key attributes depend strictly on the key, the whole key, and nothing but the key.',
        },
        {
          question_text: `What is the primary purpose of creating a B-Tree index on a frequently filtered column in PostgreSQL?`,
          option_a: 'To compress all text values in the table',
          option_b: 'To speed up lookup, range, and sorting queries by avoiding full table scans',
          option_c: 'To enforce row-level security automatically',
          option_d: 'To replace the need for foreign keys',
          correct_option: 'B',
          explanation: 'A B-Tree index organizes keys in balanced sorted order, enabling O(log n) lookups and efficient range scans.',
        },
        {
          question_text: `Which SQL JOIN returns all rows from the left table and matching rows from the right table, filling unmatched right columns with NULL?`,
          option_a: 'INNER JOIN',
          option_b: 'RIGHT JOIN',
          option_c: 'LEFT OUTER JOIN',
          option_d: 'CROSS JOIN',
          correct_option: 'C',
          explanation: 'LEFT OUTER JOIN preserves every record from the left relation and fills NULL where no right-table match exists.',
        },
        {
          question_text: `Which transaction isolation issue occurs when a transaction reads uncommitted modifications from another transaction that later rolls back?`,
          option_a: 'Phantom Read',
          option_b: 'Dirty Read',
          option_c: 'Lost Update',
          option_d: 'Deadlock',
          correct_option: 'B',
          explanation: 'A dirty read occurs when transaction B reads uncommitted data written by transaction A that is subsequently rolled back.',
        },
      ],
    },
    {
      keywords: ['react', 'http', 'rest', 'api', 'web', 'dom', 'css', 'html', 'jwt', 'auth', 'javascript', 'typescript'],
      questions: [
        {
          question_text: `Which HTTP status code is most appropriate when a client attempts to submit a duplicate resource that conflicts with existing state?`,
          option_a: '200 OK',
          option_b: '401 Unauthorized',
          option_c: '404 Not Found',
          option_d: '409 Conflict',
          correct_option: 'D',
          explanation: 'HTTP 409 Conflict clearly communicates that the request could not be completed due to a conflict with current server state (e.g., duplicate submission).',
        },
        {
          question_text: `In React, what is the primary purpose of the dependency array passed to the useEffect hook?`,
          option_a: 'To declare CSS class names for the component',
          option_b: 'To control when the effect re-executes based on changed values',
          option_c: 'To enforce TypeScript strict mode',
          option_d: 'To persist component state in localStorage automatically',
          correct_option: 'B',
          explanation: 'React re-runs a useEffect callback only when one of the values listed in its dependency array changes between renders.',
        },
        {
          question_text: `Which security practice is essential before storing user passwords in a relational database?`,
          option_a: 'Encoding them in Base64',
          option_b: 'Hashing them with a slow salted algorithm such as bcrypt or Argon2',
          option_c: 'Storing them in uppercase plaintext',
          option_d: 'Compressing them with gzip',
          correct_option: 'B',
          explanation: 'Adaptive salted password hashes like bcrypt resist rainbow table and brute-force attacks, whereas Base64 is reversible encoding.',
        },
        {
          question_text: `In REST API design, what does it mean for an HTTP method like PUT or DELETE to be idempotent?`,
          option_a: 'It requires no authentication header',
          option_b: 'Repeating the exact same request yields the same resulting server state',
          option_c: 'It always executes in under 10 milliseconds',
          option_d: 'It cannot return a JSON response body',
          correct_option: 'B',
          explanation: 'Idempotency guarantees that issuing the same request multiple times has the same side effect as issuing it once.',
        },
      ],
    },
    {
      keywords: ['machine learning', 'ml', 'regression', 'classification', 'neural', 'overfit', 'gradient', 'model', 'ai', 'training', 'feature'],
      questions: [
        {
          question_text: `In Machine Learning, which symptom strongly indicates that a model is overfitting the training dataset?`,
          option_a: 'Low training accuracy and low validation accuracy',
          option_b: 'Very high training accuracy but significantly lower validation/test accuracy',
          option_c: 'Equal accuracy across training and test sets',
          option_d: 'Zero loss on validation data before training starts',
          correct_option: 'B',
          explanation: 'Overfitting occurs when a model memorizes noise in the training set, leading to strong training performance but poor generalization.',
        },
        {
          question_text: `Which evaluation metric is most informative for a binary classifier when classes are heavily imbalanced (e.g., 2% positive cases)?`,
          option_a: 'Raw Accuracy alone',
          option_b: 'F1-Score and Precision-Recall AUC',
          option_c: 'Training Epoch Count',
          option_d: 'Mean Feature Length',
          correct_option: 'B',
          explanation: 'Raw accuracy can mislead on imbalanced datasets; F1-Score balances precision and recall for the minority class.',
        },
        {
          question_text: `What is the role of the learning rate hyperparameter in gradient descent optimization?`,
          option_a: 'It determines the number of output classes',
          option_b: 'It controls the step size taken toward minimizing the loss function at each update',
          option_c: 'It randomly drops input features during inference',
          option_d: 'It converts categorical labels to numbers',
          correct_option: 'B',
          explanation: 'Too high a learning rate may overshoot the minimum and diverge, while too low a rate leads to very slow convergence.',
        },
        {
          question_text: `Which technique reduces model variance by averaging predictions from multiple decision trees trained on bootstrapped subsets?`,
          option_a: 'Random Forest (Bagging)',
          option_b: 'Linear Interpolation',
          option_c: 'One-Hot Encoding',
          option_d: 'K-Means Clustering',
          correct_option: 'A',
          explanation: 'Random Forest combines bagging and random feature subsets to reduce overfitting compared to a single deep decision tree.',
        },
      ],
    },
  ];

  const matched = banks.find((b) => b.keywords.some((kw) => lower.includes(kw)));
  const results: GeneratedQuestion[] = [];

  if (matched) {
    for (const q of matched.questions) {
      if (results.length >= count) break;
      results.push({ ...q, topic, difficulty, marks, ai_provider: 'builtin-nlp' });
    }
  }

  const genericTemplates = [
    {
      question_text: `What is the primary objective of applying structured principles in ${topic}?`,
      option_a: `To improve correctness, maintainability, and predictable outcomes when working with ${topic}`,
      option_b: `To eliminate all documentation and validation requirements`,
      option_c: `To replace theoretical understanding with guesswork`,
      option_d: `To ensure results cannot be reproduced or verified`,
      correct_option: 'A' as OptionKey,
      explanation: `Structured application of ${topic} principles improves reliability, clarity, and measurable performance.`,
    },
    {
      question_text: `When evaluating a solution related to ${topic} (${difficulty.toLowerCase()} level), which criterion is MOST important?`,
      option_a: `Number of unrelated features added`,
      option_b: `Correctness, efficiency, and alignment with defined requirements`,
      option_c: `Using the longest possible implementation`,
      option_d: `Avoiding testing until after deployment`,
      correct_option: 'B' as OptionKey,
      explanation: `Sound engineering and academic evaluation in ${topic} prioritize correctness, efficiency, and requirement compliance.`,
    },
    {
      question_text: `Which practice best strengthens a learner's mastery of ${topic} after scoring below 50% in an assessment?`,
      option_a: `Skipping the topic completely in future modules`,
      option_b: `Reviewing foundational learning materials and practicing targeted problems on weak sub-concepts`,
      option_c: `Memorizing answer keys without understanding explanations`,
      option_d: `Ignoring feedback and attempting the exam blindly`,
      correct_option: 'B' as OptionKey,
      explanation: `Targeted revision of core learning materials paired with deliberate practice directly addresses conceptual gaps in ${topic}.`,
    },
    {
      question_text: `In real-world problem solving involving ${topic}, why is iterative testing and verification recommended?`,
      option_a: `To detect edge cases and conceptual mistakes early before scaling`,
      option_b: `To slow down project completion deliberately`,
      option_c: `To bypass error handling altogether`,
      option_d: `To make outputs harder to interpret`,
      correct_option: 'A' as OptionKey,
      explanation: `Iterative verification surfaces assumptions, boundary failures, and bugs early in ${topic} workflows.`,
    },
  ];

  let idx = 0;
  while (results.length < count) {
    const t = genericTemplates[idx % genericTemplates.length];
    results.push({
      topic,
      difficulty,
      question_text: idx >= genericTemplates.length ? `[Set ${Math.floor(idx / genericTemplates.length) + 1}] ${t.question_text}` : t.question_text,
      option_a: t.option_a,
      option_b: t.option_b,
      option_c: t.option_c,
      option_d: t.option_d,
      correct_option: t.correct_option,
      explanation: t.explanation,
      marks,
      ai_provider: 'builtin-nlp',
    });
    idx++;
  }

  return results;
}

function generateWithBuiltinNlp(input: GenerateQuestionsInput): GeneratedQuestion[] {
  const { topic, difficulty, count, materialContent, materialTitle } = input;
  const marks = difficulty === 'HARD' ? 3 : difficulty === 'MEDIUM' ? 2 : 1;
  const generated: GeneratedQuestion[] = [];

  if (materialContent && materialContent.trim().length >= 60) {
    const concepts = extractConceptsFromMaterial(materialContent);
    const defaultDistractors = [
      'A purely decorative formatting layer unrelated to system logic',
      'An approach that discards data permanently before validation',
      'A manual workaround that disables automated verification',
      'A deprecated convention replaced by unindexed linear scanning',
    ];

    for (let i = 0; i < concepts.length && generated.length < count; i++) {
      const target = concepts[i];
      const otherDefs = concepts
        .filter((_, j) => j !== i)
        .map((c) => capitalize(c.definition.slice(0, 110)));

      const poolDistractors = [...otherDefs, ...defaultDistractors];
      const correctText = capitalize(target.definition.slice(0, 120));

      const distractors: string[] = [];
      for (const d of poolDistractors) {
        if (d.toLowerCase() !== correctText.toLowerCase() && !distractors.includes(d)) {
          distractors.push(d);
        }
        if (distractors.length === 3) break;
      }

      const rawOptions = deterministicShuffle([correctText, ...distractors], i + topic.length + count);
      const correctOpt = pickCorrectKey(rawOptions, correctText);

      const promptPrefix =
        difficulty === 'HARD'
          ? `According to "${materialTitle || topic}", which statement MOST accurately characterizes`
          : difficulty === 'MEDIUM'
          ? `Based on the course material on ${topic}, how is`
          : `In the context of ${topic}, what best describes`;

      generated.push({
        topic,
        difficulty,
        question_text: `${promptPrefix} **${target.term}**${difficulty === 'MEDIUM' ? ' defined?' : '?'}`,
        option_a: rawOptions[0],
        option_b: rawOptions[1],
        option_c: rawOptions[2],
        option_d: rawOptions[3],
        correct_option: correctOpt,
        explanation: `From learning material "${materialTitle || topic}": "${target.sourceSentence}"`,
        marks,
        ai_provider: 'builtin-nlp',
      });
    }

    // Also add reverse term-identification questions if more needed
    for (let i = 0; i < concepts.length && generated.length < count; i++) {
      const target = concepts[i];
      const otherTerms = concepts.filter((_, j) => j !== i).map((c) => c.term);
      const fallbackTerms = ['Linear Buffer', 'Static Alias', 'Passive Proxy', 'Unbounded Cache'];
      const distractors: string[] = [];
      for (const t of [...otherTerms, ...fallbackTerms]) {
        if (t.toLowerCase() !== target.term.toLowerCase() && !distractors.includes(t)) {
          distractors.push(t);
        }
        if (distractors.length === 3) break;
      }
      const rawOptions = deterministicShuffle([target.term, ...distractors], i * 3 + 5);
      const correctOpt = pickCorrectKey(rawOptions, target.term);

      generated.push({
        topic,
        difficulty,
        question_text: `Which concept from "${materialTitle || topic}" ${target.definition.toLowerCase().startsWith('a ') || target.definition.toLowerCase().startsWith('an ') || target.definition.toLowerCase().startsWith('the ') ? 'is described as' : 'corresponds to'}: "${target.definition.slice(0, 120)}"?`,
        option_a: rawOptions[0],
        option_b: rawOptions[1],
        option_c: rawOptions[2],
        option_d: rawOptions[3],
        correct_option: correctOpt,
        explanation: `Source sentence: "${target.sourceSentence}"`,
        marks,
        ai_provider: 'builtin-nlp',
      });
    }
  }

  if (generated.length < count) {
    const fallback = buildCuratedFallback(topic, difficulty, count - generated.length);
    generated.push(...fallback);
  }

  return generated.slice(0, count);
}
