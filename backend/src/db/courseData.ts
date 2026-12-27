export interface MaterialSpec {
  title: string;
  material_type: 'PDF' | 'PPT' | 'VIDEO' | 'LINK' | 'NOTES' | 'PRACTICE' | 'DOC';
  description: string;
  external_url?: string;
  ext?: string;
  mimeType?: string;
  generatePdf?: boolean;
  content: string;
}

export interface ModuleSpec {
  module_group: string;
  topics: string[];
  /** Materials specified for this module; attached across all topics in the module so NO topic is empty */
  materials: MaterialSpec[];
  videoUrl: string;
  videoTitle: string;
}

export interface CourseSpec {
  code: 'JAVA101' | 'WEB101' | 'ML101' | 'DS101';
  title: string;
  description: string;
  category: string;
  duration: string;
  instructorKey: 'arjun' | 'geeta';
  modules: ModuleSpec[];
}

export const COURSE_CATALOG_DATA: CourseSpec[] = [
  // =========================================================================
  // COURSE 1: JAVA PROGRAMMING (Instructor: Prof. Arjun - CSE)
  // =========================================================================
  {
    code: 'JAVA101',
    title: 'Java Programming',
    description:
      'Complete Core & Advanced Java curriculum covering JVM architecture, OOP, collections, Java 8 streams, multithreading, JDBC, and a Student Management System capstone project.',
    category: 'Computer Science',
    duration: '12 Weeks',
    instructorKey: 'arjun',
    modules: [
      {
        module_group: '1. Introduction',
        topics: ['Java introduction', 'Features of Java', 'JDK, JRE, and JVM', 'Java architecture'],
        videoTitle: 'Java Introduction, JDK JRE JVM Architecture (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=eIrMbAQSU34',
        materials: [
          {
            title: 'Java Introduction & Architecture Notes (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'PDF notes explaining Java history, platform independence, WORA, features, JDK, JRE, and JVM internals.',
            external_url: 'https://docs.oracle.com/javase/tutorial/getStarted/intro/index.html',
            content: `Overview:
Java is a high-level, object-oriented, platform-independent programming language developed by Sun Microsystems (now Oracle). It follows the Write Once, Run Anywhere (WORA) principle via bytecode compilation.

Key Features of Java:
- Simple & Object-Oriented: Everything revolves around classes and objects with automatic garbage collection.
- Platform Independent: javac compiles .java source into .class bytecode executed on any OS with a JVM.
- Secure & Robust: Strong static typing, exception handling, no explicit pointers, bytecode verification.
- Multithreaded & Portable: Built-in concurrency APIs and uniform primitive sizes across architectures.

JDK vs JRE vs JVM:
- JVM (Java Virtual Machine): Loads, verifies, and executes bytecode using an interpreter and JIT compiler.
- JRE (Java Runtime Environment): Contains the JVM plus core standard class libraries to run Java apps.
- JDK (Java Development Kit): Includes the JRE plus development tools (javac, javadoc, jdb, jar).

Architecture Flow:
Source Code (.java) -> javac Compiler -> Bytecode (.class) -> Class Loader -> JVM Execution Engine -> Machine Code`,
          },
          {
            title: 'Java Architecture & Ecosystem Slides (PPT)',
            material_type: 'PPT',
            generatePdf: true,
            description: 'Lecture slide deck visualizing ClassLoader, Runtime Data Areas (Heap, Stack, Method Area), and JIT Compiler.',
            external_url: 'https://www.oracle.com/java/technologies/',
            content: `Slide 1 - What is Java:
Platform-independent, compiled-and-interpreted OOP language powering enterprise backends and Android.

Slide 2 - ClassLoader Subsystem:
Loads Bootstrap, Extension, and Application classes into JVM memory dynamically.

Slide 3 - Runtime Data Areas:
- Method Area: Class metadata & static variables.
- Heap Area: All object instances and arrays.
- Stack Area: Per-thread call frames and local variables.
- PC Register & Native Method Stack.

Slide 4 - First Java Program:
public class HelloWorld {
  public static void main(String[] args) {
    System.out.println("Hello, Java!");
  }
}`,
          },
        ],
      },
      {
        module_group: '2. Fundamentals',
        topics: ['Variables', 'Data types', 'Operators', 'Type casting'],
        videoTitle: 'Java Variables, Data Types & Type Casting (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=UmnCZ7-9yDY',
        materials: [
          {
            title: 'Variables, Data Types & Casting Notes (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'Complete PDF reference for primitive/non-primitive data types, operators, and widening/narrowing casts.',
            external_url: 'https://docs.oracle.com/javase/tutorial/java/nutsandbolts/datatypes.html',
            content: `Variables in Java:
Local variables (inside methods), Instance variables (per object), Static variables (shared per class).

Primitive Data Types (8):
byte (1B), short (2B), int (4B), long (8B), float (4B), double (8B), char (2B Unicode), boolean (1 bit).

Operators:
Arithmetic (+ - * / %), Relational (== != < > <= >=), Logical (&& || !), Bitwise (& | ^ ~), Assignment (= += -=), Ternary (?:).

Type Casting:
- Widening (Implicit): byte -> short -> int -> long -> float -> double.
- Narrowing (Explicit): double d = 9.7; int i = (int) d; // 9`,
          },
          {
            title: 'Java Fundamentals Code Files',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Runnable Java example file demonstrating Scanner input, primitive types, operators, and explicit casting.',
            content: `// FundamentalsDemo.java
import java.util.Scanner;

public class FundamentalsDemo {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int a = 15, b = 4;
    double division = (double) a / b; // Explicit widening cast
    int truncated = (int) 9.85;       // Explicit narrowing cast
    boolean isValid = (a > b) && (b != 0);

    System.out.println("Exact division: " + division);
    System.out.println("Truncated int: " + truncated);
    System.out.println("Logical check: " + isValid);
    sc.close();
  }
}`,
          },
        ],
      },
      {
        module_group: '3. Control Statements',
        topics: ['If-else', 'Switch statement', 'Loops (for, while, do-while)', 'Break and continue'],
        videoTitle: 'Java Conditional Statements & Loops Tutorial (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=r59xYe3Vyks',
        materials: [
          {
            title: 'Control Statements Lecture Deck (PPT)',
            material_type: 'PPT',
            generatePdf: true,
            description: 'Slide presentation on decision branching, switch expressions, entry vs exit loops, and jump statements.',
            external_url: 'https://docs.oracle.com/javase/tutorial/java/nutsandbolts/flow.html',
            content: `Decision Making:
- if / else-if / else executes conditional branches based on boolean expressions.
- switch cleanly dispatches discrete int, char, String, or enum cases (remember break!).

Looping Constructs:
- for: Fixed iteration count with init, condition, update.
- while: Entry-controlled loop for condition-driven repetition.
- do-while: Exit-controlled loop guaranteed to execute at least once.

Jump Statements:
- break: Terminates the enclosing loop or switch immediately.
- continue: Skips remaining body of the current iteration and moves to next.`,
          },
          {
            title: 'Control Statements Practice Questions',
            material_type: 'PRACTICE',
            ext: '.txt',
            mimeType: 'text/plain',
            description: '10 graded practice exercises covering grade calculator, prime checker, Fibonacci, and pattern loops.',
            content: `Control Statements Practice Sheet:
1. Check whether an integer is positive, negative, or zero using if-else.
2. Build a simple calculator (+, -, *, /) using a switch statement.
3. Print all prime numbers between 1 and 100 using nested for loops.
4. Compute the sum of digits of a number using a while loop.
5. Display a menu at least once using do-while until the user enters 0.
6. Print numbers 1..50 skipping multiples of 5 using continue.
7. Stop reading input immediately when a negative value arrives using break.
8. Generate the first N Fibonacci numbers.
9. Reverse a given integer and check if it is a palindrome.
10. Print a right-angled triangle star pattern for N rows.`,
          },
        ],
      },
      {
        module_group: '4. Methods & Arrays',
        topics: ['Methods', 'Parameters and return types', '1D arrays', '2D arrays'],
        videoTitle: 'Java Methods & Arrays Deep Dive (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=L06uGnF4IpY',
        materials: [
          {
            title: 'Methods & Arrays Study Guide (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'PDF covering method signatures, pass-by-value semantics, recursion, 1D arrays, and 2D matrix traversal.',
            external_url: 'https://docs.oracle.com/javase/tutorial/java/nutsandbolts/arrays.html',
            content: `Java Methods:
Syntax: modifier returnType methodName(paramType param) { ... }
- Java is strictly pass-by-value (object references are passed by value of the reference).
- Method overloading allows same name with different parameter lists.

One-Dimensional Arrays:
int[] scores = {85, 90, 78, 92};
- Fixed size, zero-indexed, contiguous heap storage, accessed via scores.length.

Two-Dimensional Arrays:
int[][] matrix = new int[3][3];
- Array of arrays; supports rectangular and jagged layouts.
- Traverse using outer loop i (rows) and inner loop j (columns).`,
          },
          {
            title: 'Methods & Arrays Coding Exercises',
            material_type: 'PRACTICE',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Hands-on coding exercises for array rotation, binary search, matrix multiplication, and recursive factorial.',
            content: `Coding Exercises (Methods & Arrays):
1. Write a method isPrime(int n) returning boolean and call it for an array.
2. Find the largest, second largest, and smallest element in a 1D array.
3. Reverse an array in-place without allocating a second array.
4. Implement linear search and binary search methods.
5. Perform matrix addition and transpose on a 3x3 2D array.
6. Write matrix multiplication for compatible dimensions.
7. Rotate an array left by K positions.
8. Compute row sums and column sums for a student marks 2D table.`,
          },
        ],
      },
      {
        module_group: '5. OOP',
        topics: ['Classes and objects', 'Inheritance', 'Polymorphism', 'Abstraction', 'Encapsulation'],
        videoTitle: 'Object Oriented Programming in Java (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=bSrm9RXwBaI',
        materials: [
          {
            title: 'Four Pillars of OOP in Java (PPT)',
            material_type: 'PPT',
            generatePdf: true,
            description: 'Comprehensive slide deck on classes, constructors, this/super, inheritance, polymorphism, abstract classes, and interfaces.',
            external_url: 'https://docs.oracle.com/javase/tutorial/java/concepts/index.html',
            content: `Slide 1 - Classes & Objects:
Class = blueprint (fields + methods). Object = runtime instance created with new.

Slide 2 - Encapsulation:
Bundle fields as private and expose controlled public getters/setters to protect invariants.

Slide 3 - Inheritance:
IS-A relationship via extends. Supports single, multilevel, and hierarchical inheritance. Use super() to call parent constructor.

Slide 4 - Polymorphism:
- Compile-time: Method overloading (same name, different params).
- Runtime: Method overriding (dynamic method dispatch via parent reference).

Slide 5 - Abstraction:
- Abstract classes: Partial abstraction (abstract + concrete methods + state).
- Interfaces: Contract defining behavior; supports multiple inheritance of type.`,
          },
          {
            title: 'Java OOP Sample Programs',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Complete Java source programs demonstrating Encapsulation, Inheritance, Dynamic Dispatch, and Interfaces.',
            content: `// OOPDemo.java
interface Payable {
  double calculatePay();
}

abstract class Employee implements Payable {
  private String name;
  protected double baseSalary;
  Employee(String name, double baseSalary) {
    this.name = name;
    this.baseSalary = baseSalary;
  }
  public String getName() { return name; }
}

class FullTimeEmployee extends Employee {
  private double bonus;
  FullTimeEmployee(String name, double base, double bonus) {
    super(name, base);
    this.bonus = bonus;
  }
  @Override
  public double calculatePay() { return baseSalary + bonus; }
}`,
          },
        ],
      },
      {
        module_group: '6. Strings',
        topics: ['String class', 'StringBuilder', 'StringBuffer', 'String methods'],
        videoTitle: 'Java Strings, StringBuilder & StringBuffer (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=ZLDwskEhIFg',
        materials: [
          {
            title: 'Java String Pool & Mutability Notes (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'Detailed PDF explaining String immutability, String Constant Pool, StringBuilder vs StringBuffer, and key APIs.',
            external_url: 'https://docs.oracle.com/javase/8/docs/api/java/lang/String.html',
            content: `String (Immutable):
Stored in the String Constant Pool (SCP) for memory reuse. Modifying a String creates a new object.
Always compare contents with .equals(), not == (which compares references).

StringBuilder (Mutable, Fast):
Not synchronized / not thread-safe. Best choice for concatenations inside loops in single-threaded code.

StringBuffer (Mutable, Thread-Safe):
All public methods are synchronized. Safe for concurrent multi-threaded string mutations.

Essential Methods:
length(), charAt(), substring(), indexOf(), toUpperCase(), toLowerCase(), trim(), split(), replace(), contains(), equalsIgnoreCase().`,
          },
          {
            title: 'Strings Coding Tasks Worksheet',
            material_type: 'PRACTICE',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Coding challenges on palindromes, anagrams, word frequency, and StringBuilder performance.',
            content: `Strings Coding Tasks:
1. Check if two strings are anagrams ignoring spaces and case.
2. Reverse each word in a sentence while preserving word order.
3. Count vowels, consonants, digits, and special characters in a string.
4. Implement palindrome check using StringBuilder.reverse().
5. Find the first non-repeating character in a string.
6. Compress a string using run-length encoding (e.g., aaabb -> a3b2).
7. Benchmark concatenating 50,000 strings with String vs StringBuilder.`,
          },
        ],
      },
      {
        module_group: '7. Exception Handling',
        topics: ['Try and catch', 'Finally block', 'Throw and throws'],
        videoTitle: 'Java Exception Handling Complete Guide (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=1XAfapkBQjk',
        materials: [
          {
            title: 'Java Exception Hierarchy & Handling (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'PDF covering Throwable hierarchy, checked vs unchecked exceptions, try-catch-finally, throw, throws, and custom exceptions.',
            external_url: 'https://docs.oracle.com/javase/tutorial/essential/exceptions/index.html',
            content: `Exception Hierarchy:
Throwable -> Error (JVM-level, unrecoverable) & Exception (application-level).
- Checked Exceptions (compile-time): IOException, SQLException, ClassNotFoundException.
- Unchecked Exceptions (runtime): NullPointerException, ArithmeticException, ArrayIndexOutOfBoundsException.

Keywords:
- try: Wraps risky code that may throw an exception.
- catch: Handles specific exception types (order subclass before superclass).
- finally: Always runs for cleanup (or prefer try-with-resources for AutoCloseable).
- throw: Explicitly raises an exception instance inside a method body.
- throws: Declares checked exceptions a method may propagate to its caller.`,
          },
          {
            title: 'Exception Handling Code Examples',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Custom exception class, multiple catch blocks, try-with-resources, and throw/throws example code.',
            content: `// ExceptionDemo.java
class InsufficientBalanceException extends Exception {
  public InsufficientBalanceException(String msg) { super(msg); }
}

public class BankAccount {
  private double balance = 1000;
  public void withdraw(double amount) throws InsufficientBalanceException {
    if (amount <= 0) throw new IllegalArgumentException("Amount must be positive");
    if (amount > balance) throw new InsufficientBalanceException("Balance too low");
    balance -= amount;
  }
  public static void main(String[] args) {
    BankAccount acc = new BankAccount();
    try { acc.withdraw(1500); }
    catch (InsufficientBalanceException e) { System.out.println("Caught: " + e.getMessage()); }
    finally { System.out.println("Transaction audit complete."); }
  }
}`,
          },
        ],
      },
      {
        module_group: '8. Collections',
        topics: ['List and ArrayList', 'Set', 'Map and HashMap'],
        videoTitle: 'Java Collections Framework Full Tutorial (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=rzA7UJ-hQn4',
        materials: [
          {
            title: 'Java Collections Framework Slides (PPT)',
            material_type: 'PPT',
            generatePdf: true,
            description: 'Visual comparison of List, Set, Queue, Map, ArrayList vs LinkedList, HashSet vs TreeSet, and HashMap internals.',
            external_url: 'https://docs.oracle.com/javase/tutorial/collections/index.html',
            content: `Collections Framework Core Interfaces:
- List (ordered, allows duplicates): ArrayList (fast random access O(1)), LinkedList (fast insert/delete at ends).
- Set (unique elements): HashSet (O(1) hash lookup), LinkedHashSet (insertion order), TreeSet (sorted O(log n)).
- Map (key-value pairs, unique keys): HashMap (O(1) avg), LinkedHashMap, TreeMap (sorted keys).

Important Contract:
If you override equals() on custom key objects, ALWAYS override hashCode() consistently!

Generics & Iteration:
Use List<String> for compile-time type safety and iterate via enhanced for-loop, Iterator, or forEach().`,
          },
          {
            title: 'Collections Coding Problems Sheet',
            material_type: 'PRACTICE',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Practical problems using ArrayList, HashSet, HashMap, and custom Comparator sorting.',
            content: `Collections Coding Problems:
1. Count word frequencies in a paragraph using HashMap<String, Integer>.
2. Remove duplicate elements from an ArrayList while preserving order using LinkedHashSet.
3. Sort a List<Student> by marks descending and then name ascending using Comparator.
4. Implement a phone book directory with add, search, and delete using HashMap.
5. Find the intersection and union of two sets using HashSet.
6. Group employees by department into Map<String, List<Employee>>.`,
          },
        ],
      },
      {
        module_group: '9. Advanced Java',
        topics: ['Java 8 and lambda expressions', 'Streams API', 'Multithreading', 'JDBC'],
        videoTitle: 'Java 8 Lambdas, Streams & Functional Programming (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=f5j1TaJlc0w',
        materials: [
          {
            title: 'Advanced Java: Java 8, Threads & JDBC (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'In-depth PDF covering functional interfaces, lambda expressions, Stream pipelines, ExecutorService, and JDBC CRUD.',
            external_url: 'https://docs.oracle.com/javase/8/docs/api/java/util/stream/Stream.html',
            content: `Java 8 Features:
- Functional Interfaces: Single abstract method (Predicate, Function, Consumer, Supplier).
- Lambda Expressions: (x, y) -> x + y for concise behavior passing.
- Stream API: Declarative pipelines using filter(), map(), sorted(), reduce(), collect().
- Optional<T>: Null-safe container eliminating NullPointerException bugs.

Multithreading:
Create threads via Runnable/Callable + ExecutorService thread pool. Protect shared mutable state with synchronized, locks, or concurrent collections.

JDBC Steps:
1. Load Driver  2. Open Connection  3. Create PreparedStatement (prevents SQL injection!)  4. Execute Query & Process ResultSet  5. Close resources (try-with-resources).`,
          },
          {
            title: 'Streams, Threads & JDBC Code Files',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Sample code showing Stream filtering/grouping, Runnable thread execution, and parameterized JDBC query.',
            content: `// AdvancedJavaDemo.java
import java.util.*;
import java.util.stream.*;

public class AdvancedJavaDemo {
  public static void main(String[] args) {
    List<Integer> marks = List.of(42, 88, 76, 35, 95, 61);
    List<Integer> passedSorted = marks.stream()
      .filter(m -> m >= 50)
      .sorted(Comparator.reverseOrder())
      .collect(Collectors.toList());
    System.out.println("Passed (desc): " + passedSorted);

    Runnable task = () -> System.out.println("Running on " + Thread.currentThread().getName());
    new Thread(task).start();
  }
}`,
          },
        ],
      },
      {
        module_group: '10. Project',
        topics: ['Student Management System'],
        videoTitle: 'Build a Java Student Management System Project (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=ZoyzvFhWm4Y',
        materials: [
          {
            title: 'Student Management System Project Document (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'Complete capstone specification: requirements, class diagram, menu workflows, JDBC schema, and grading rubric.',
            external_url: 'https://docs.oracle.com/javase/tutorial/jdbc/basics/index.html',
            content: `Project Title: Console & JDBC Student Management System

Objectives:
Apply OOP, Collections, Exception Handling, File I/O, and JDBC in one cohesive Java application.

Core Features:
1. Add, update, delete, and search students by Roll Number or Name.
2. Assign courses and record subject marks.
3. Compute GPA, pass/fail status, and department toppers using Streams.
4. Persist records to PostgreSQL/MySQL via PreparedStatement (or CSV backup).
5. Validate inputs with custom exceptions (InvalidMarksException, StudentNotFoundException).

Evaluation Rubric:
- Clean OOP Design (25%), Exception & Validation Handling (20%), Collections/Streams (20%), Persistence (20%), Testing & Demo (15%).`,
          },
          {
            title: 'Student Management System Source Code',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Starter Java architecture containing Student model, StudentService repository, and menu-driven Main class.',
            content: `// StudentManagementApp.java
import java.util.*;

record Student(int id, String name, String dept, double marks) {}

public class StudentManagementApp {
  private static final Map<Integer, Student> store = new HashMap<>();
  public static void main(String[] args) {
    store.put(1, new Student(1, "Deepak", "CSE", 86.5));
    store.put(2, new Student(2, "Rishik", "CSE", 74.0));
    store.values().stream()
      .sorted(Comparator.comparingDouble(Student::marks).reversed())
      .forEach(System.out::println);
  }
}`,
          },
        ],
      },
    ],
  },

  // =========================================================================
  // COURSE 2: WEB DEVELOPMENT (Instructor: Prof. Arjun - CSE)
  // =========================================================================
  {
    code: 'WEB101',
    title: 'Web Development',
    description:
      'End-to-end modern full-stack web engineering covering semantic HTML5, CSS Flexbox/Grid, JavaScript ES6+, React.js, Node.js/Express REST APIs, MongoDB, JWT Auth, Deployment, and a full-stack capstone project.',
    category: 'Web Engineering',
    duration: '12 Weeks',
    instructorKey: 'arjun',
    modules: [
      {
        module_group: '1. HTML',
        topics: ['Elements and tags', 'Attributes', 'Forms and tables', 'Semantic HTML'],
        videoTitle: 'HTML5 Full Course for Beginners (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=pQN-pnXPaVg',
        materials: [
          {
            title: 'HTML5 Elements, Forms & Semantic Guide (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'Structured PDF notes covering document skeleton, tags, attributes, accessible forms, tables, and semantic landmarks.',
            external_url: 'https://developer.mozilla.org/en-US/docs/Web/HTML',
            content: `HTML Document Structure:
<!DOCTYPE html>, <html>, <head> (meta, title, links), <body> (visible content).

Core Elements & Attributes:
Headings (h1-h6), <p>, <a href>, <img src alt>, lists (ul/ol/li), tables (table/thead/tbody/tr/th/td).
Attributes provide metadata (id, class, href, src, alt, required, placeholder).

Forms & Inputs:
<form action method> with <label for>, <input type="text|email|password|date|radio|checkbox">, <select>, <textarea>, <button>.

Semantic HTML5:
<header>, <nav>, <main>, <section>, <article>, <aside>, <footer> improve accessibility (screen readers) and SEO.`,
          },
          {
            title: 'HTML Fundamentals Presentation (PPT)',
            material_type: 'PPT',
            generatePdf: true,
            description: 'Lecture slides with form validation attributes, table spanning (colspan/rowspan), and semantic layout diagrams.',
            external_url: 'https://www.w3schools.com/html/',
            content: `Slide 1 - Block vs Inline Elements:
Block elements (div, p, h1, section) start on a new line; inline elements (span, a, strong) flow inside text.

Slide 2 - Accessibility Best Practices:
Always include alt on images, associate labels with inputs, and maintain logical heading hierarchy.

Slide 3 - Semantic Layout Blueprint:
header (brand) -> nav (links) -> main (article + section) -> aside (sidebar) -> footer (copyright).`,
          },
        ],
      },
      {
        module_group: '2. CSS',
        topics: ['Selectors and box model', 'Flexbox', 'CSS Grid', 'Responsive design'],
        videoTitle: 'CSS Flexbox, Grid & Responsive Design (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=1Rs2ND1ryYc',
        materials: [
          {
            title: 'CSS Box Model, Flexbox & Grid Notes (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'PDF covering specificity, box-sizing, Flexbox 1D axes, CSS Grid 2D tracks, and media queries.',
            external_url: 'https://developer.mozilla.org/en-US/docs/Web/CSS',
            content: `CSS Box Model:
Content -> Padding -> Border -> Margin. Always set * { box-sizing: border-box; } for predictable sizing.

Selectors & Specificity:
Element (1) < Class/Attribute/Pseudo-class (10) < ID (100) < Inline (1000).

Flexbox (1D Layout):
display: flex; justify-content (main axis); align-items (cross axis); flex-wrap; gap.

CSS Grid (2D Layout):
display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem.

Responsive Design:
Mobile-first approach with fluid units (rem, %, vw) and @media (min-width: 768px) breakpoints.`,
          },
          {
            title: 'Responsive CSS Starter Files',
            material_type: 'NOTES',
            ext: '.css',
            mimeType: 'text/css',
            description: 'Clean CSS starter stylesheet featuring variables, Flexbox navbar, responsive Grid cards, and media queries.',
            content: `:root { --primary: #2563eb; --bg: #f8fafc; --text: #0f172a; }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: system-ui, sans-serif; background: var(--bg); color: var(--text); }
.navbar { display: flex; justify-content: space-between; align-items: center; padding: 1rem 2rem; }
.card-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 1.25rem; }
@media (max-width: 640px) { .navbar { flex-direction: column; gap: 0.75rem; } }`,
          },
        ],
      },
      {
        module_group: '3. JavaScript Basics',
        topics: ['Variables and operators', 'Functions', 'Arrays', 'Objects'],
        videoTitle: 'JavaScript Fundamentals Crash Course (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=W6NZfCO5SIk',
        materials: [
          {
            title: 'JavaScript Basics Study Guide (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'PDF covering let/const/var scoping, data types, strict equality, functions, arrays, and object manipulation.',
            external_url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide',
            content: `Variables:
- const: Block-scoped, cannot be reassigned (preferred default).
- let: Block-scoped, mutable.
- var: Function-scoped (legacy, hoisted).

Operators & Equality:
Prefer === (strict equality, checks value and type) over == (coercive).

Functions:
Declarations, expressions, arrow functions (const add = (a, b) => a + b), default parameters.

Arrays & Objects:
Array methods: push, pop, map, filter, reduce, find, some, every.
Objects store key-value pairs; support destructuring const { name, role } = user; and spread { ...user }.`,
          },
          {
            title: 'JavaScript Basics Code Examples',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Runnable JS snippets practicing closures, array higher-order functions, and object destructuring.',
            content: `// js_basics.js
const students = [
  { name: 'Ramya', score: 88 },
  { name: 'Isha', score: 62 },
  { name: 'Rohit', score: 45 },
];
const passed = students.filter((s) => s.score >= 50).map((s) => s.name);
const avg = students.reduce((sum, s) => sum + s.score, 0) / students.length;
console.log({ passed, avg });`,
          },
        ],
      },
      {
        module_group: '4. Advanced JavaScript',
        topics: ['DOM manipulation', 'Events', 'Promises and async/await', 'ES6 features'],
        videoTitle: 'Async JavaScript, Promises & DOM Events (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=PoRJizFvM7s',
        materials: [
          {
            title: 'DOM, Events & Async JS Slides (PPT)',
            material_type: 'PPT',
            generatePdf: true,
            description: 'Slide deck explaining the DOM tree, event bubbling/delegation, event loop, Promises, and async/await.',
            external_url: 'https://javascript.info/async',
            content: `DOM Selection & Updates:
querySelector(), querySelectorAll(), textContent, classList.add/toggle(), createElement(), appendChild().

Events & Delegation:
addEventListener('click', fn), e.preventDefault(), event bubbling, and delegating events to a parent container.

Asynchronous JavaScript:
- Promises: pending -> fulfilled | rejected (.then/.catch/.finally).
- async/await: Clean asynchronous code wrapped in try/catch blocks.
- Promise.all() runs independent API calls concurrently.

ES6+:
Template literals, destructuring, spread/rest, optional chaining (?.), nullish coalescing (??), ES modules.`,
          },
          {
            title: 'Advanced JS & Async Exercises',
            material_type: 'PRACTICE',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Practical exercises for live search debounce, form validation, Fetch API calls, and Promise error handling.',
            content: `Advanced JS Exercises:
1. Build an interactive Todo app using event delegation on a <ul> list.
2. Implement client-side registration form validation with live error messages.
3. Fetch GitHub user profiles using async/await + fetch() with loading & error states.
4. Write a debounce(fn, delay) helper for a search input.
5. Persist dark/light theme preference in localStorage.`,
          },
        ],
      },
      {
        module_group: '5. React.js',
        topics: ['Components and JSX', 'Props and state', 'Hooks', 'React Routing'],
        videoTitle: 'React.js Complete Course with Hooks (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=bMknfKXIFA8',
        materials: [
          {
            title: 'React.js Architecture & Hooks Guide (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'PDF covering Virtual DOM, functional components, JSX, props vs state, useState/useEffect/useContext, and React Router.',
            external_url: 'https://react.dev/learn',
            content: `Core React Concepts:
- Components: Reusable UI functions returning JSX.
- Props: Immutable inputs passed from parent to child.
- State: Component-owned reactive memory updated via useState setter.

Essential Hooks:
- useState: Local reactive state.
- useEffect: Side effects (API fetching, subscriptions) with dependency array + cleanup.
- useContext: Share auth/theme state without prop drilling.
- useMemo / useCallback: Memoization for expensive renders.

Routing (React Router):
<BrowserRouter>, <Routes>, <Route path element>, <Link to>, useParams(), useNavigate(), protected route guards.`,
          },
          {
            title: 'React Hooks & Router Code Snippets',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Sample React component fetching data with useEffect, rendering states, and navigating with React Router.',
            content: `// CourseList.tsx
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

export function CourseList() {
  const [courses, setCourses] = useState([]);
  useEffect(() => {
    fetch('/api/courses').then((r) => r.json()).then((d) => setCourses(d.courses));
  }, []);
  return (
    <ul>{courses.map((c) => <li key={c.id}><Link to={\`/courses/\${c.id}\`}>{c.title}</Link></li>)}</ul>
  );
}`,
          },
        ],
      },
      {
        module_group: '6. Backend',
        topics: ['Node.js', 'Express.js', 'REST APIs'],
        videoTitle: 'Node.js & Express REST API Tutorial (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=Oe421EPjeBE',
        materials: [
          {
            title: 'Node.js, Express & REST API Slides (PPT)',
            material_type: 'PPT',
            generatePdf: true,
            description: 'Slides explaining Node event loop, Express middleware pipeline, REST HTTP verbs, status codes, and error handling.',
            external_url: 'https://expressjs.com/en/starter/hello-world.html',
            content: `Node.js Runtime:
Event-driven, non-blocking I/O built on Chrome V8 engine for scalable server APIs.

Express.js Pipeline:
Middleware chain: (req, res, next) -> logging, CORS, JSON parsing, auth guard, route handler, global error handler.

REST API Conventions:
- GET (read), POST (create 201), PUT/PATCH (update), DELETE (remove).
- Use meaningful status codes: 200 OK, 201 Created, 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 500 Server Error.`,
          },
          {
            title: 'Express REST API Source Code',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Complete Express CRUD router template with input validation and centralized error middleware.',
            content: `// server.js
import express from 'express';
const app = express();
app.use(express.json());
const items = [{ id: 1, title: 'Web Starter' }];

app.get('/api/items', (_req, res) => res.json({ items }));
app.post('/api/items', (req, res) => {
  const item = { id: items.length + 1, title: req.body.title };
  items.push(item);
  res.status(201).json({ item });
});
app.listen(5000, () => console.log('API running on :5000'));`,
          },
        ],
      },
      {
        module_group: '7. Database',
        topics: ['MongoDB', 'CRUD operations', 'Schemas and relationships'],
        videoTitle: 'MongoDB & Mongoose Complete Tutorial (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=ofme2o29ngU',
        materials: [
          {
            title: 'MongoDB, Schemas & Relationships Guide (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'PDF notes on document modeling, BSON collections, CRUD queries, indexing, embedding vs referencing.',
            external_url: 'https://www.mongodb.com/docs/manual/',
            content: `MongoDB Fundamentals:
Document-oriented NoSQL database storing flexible JSON-like BSON documents inside collections.

CRUD Operations:
- Create: insertOne(), insertMany()
- Read: find({ status: 'active' }), findOne(), projection, sort(), limit()
- Update: updateOne({ _id }, { $set: { ... } })
- Delete: deleteOne(), deleteMany()

Data Modeling:
- Embed subdocuments when data is owned tightly and read together (1-to-few).
- Reference by ObjectId with populate()/aggregation $lookup when shared or unbounded (1-to-many / many-to-many).`,
          },
          {
            title: 'MongoDB Practical Tasks Sheet',
            material_type: 'PRACTICE',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Hands-on Mongoose schema and aggregation pipeline tasks for an e-commerce catalog.',
            content: `MongoDB Practical Tasks:
1. Design User, Product, and Order schemas with timestamps and indexes.
2. Insert 10 sample products across 3 categories and query by price range.
3. Update product stock atomically using $inc when an order is placed.
4. Build an aggregation pipeline calculating total revenue per category.
5. Add compound index on { category: 1, price: 1 } and verify with explain().`,
          },
        ],
      },
      {
        module_group: '8. Authentication',
        topics: ['Login and signup', 'JWT tokens', 'bcrypt password hashing', 'Authorization'],
        videoTitle: 'JWT Authentication & Bcrypt in Node.js (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=mbsmsi7l3r4',
        materials: [
          {
            title: 'Auth, JWT & Bcrypt Security Guide (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'PDF covering salted bcrypt hashing, JWT Header.Payload.Signature structure, role-based access control, and security hygiene.',
            external_url: 'https://jwt.io/introduction',
            content: `Password Security (bcrypt):
NEVER store plain-text passwords! Hash with a per-user random salt and cost factor (e.g., 10-12 rounds) via bcrypt.hash().

JWT Anatomy:
Header (alg, typ) . Payload (userId, role, exp) . Signature (HMAC-SHA256 with secret key).

Authentication vs Authorization:
- Authentication: Verifying WHO the user is (login -> issue signed JWT).
- Authorization: Verifying WHAT the user can access (RBAC middleware checking role & ownership).

Security Checklist:
Keep JWT_SECRET in env vars, enforce expiration, validate inputs, use HTTPS in production.`,
          },
          {
            title: 'JWT & Bcrypt Middleware Code',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Production-style Express middleware verifying Bearer tokens and enforcing role permissions.',
            content: `// authMiddleware.js
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

export const hashPassword = (plain) => bcrypt.hash(plain, 10);
export const requireAuth = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Missing token' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
};`,
          },
        ],
      },
      {
        module_group: '9. Deployment',
        topics: ['Git and GitHub', 'Hosting platforms', 'Environment variables'],
        videoTitle: 'Deploy Full Stack App with Git, GitHub & Env Vars (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=RGOj5yH7evk',
        materials: [
          {
            title: 'Deployment Video Walkthrough (YouTube)',
            material_type: 'VIDEO',
            description: 'Step-by-step video walkthrough for pushing code to GitHub, configuring .env secrets, and deploying frontend/backend.',
            external_url: 'https://www.youtube.com/watch?v=RGOj5yH7evk',
            content: `Video covers:
1. git init, branching, commits, pull requests, and .gitignore.
2. Keeping secrets strictly in .env (never committed!).
3. Deploying React/Vite frontend on Vercel/Netlify and Node API on Render/Railway.`,
          },
          {
            title: 'Full Stack Deployment Guide (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'Checklist PDF for Git workflow, CI builds, CORS origins, production env variables, and post-deploy smoke tests.',
            external_url: 'https://docs.github.com/en/get-started',
            content: `Deployment Checklist:
1. Repository Hygiene: Add node_modules/, dist/, .env to .gitignore. Provide .env.example.
2. Build Verification: Run frontend & backend builds cleanly before pushing.
3. Environment Variables: Set PORT, DATABASE_URL, JWT_SECRET, FRONTEND_URL on host dashboard.
4. Hosting: Frontend -> Vercel / Netlify; Backend -> Render / Railway / Fly.io; DB -> Neon / Supabase / Atlas.
5. Verify HTTPS, CORS, auth login, API health check, and error logging after deployment.`,
          },
        ],
      },
      {
        module_group: '10. Project',
        topics: ['Full Stack E-commerce or Job Portal'],
        videoTitle: 'Full Stack E-commerce / Job Portal Walkthrough (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=0riHps91AzE',
        materials: [
          {
            title: 'Full Stack Capstone Project Documentation (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'Project spec for building either an E-commerce store or Job Portal with React, Node/Express, DB, and JWT auth.',
            external_url: 'https://react.dev/learn/start-a-new-react-project',
            content: `Choose Option A (E-Commerce) or Option B (Job Portal):

Option A - E-Commerce Platform:
Product listings with search/filters, cart & checkout workflow, order history, admin product CRUD, JWT auth.

Option B - Job Portal:
Recruiter job posting & applicant review, candidate profile & resume link, job search/filter, application status tracker.

Deliverables:
- Public GitHub repository + README with setup & demo credentials.
- Responsive UI + REST API + persistent DB + deployed live link.`,
          },
          {
            title: 'Capstone Project Starter Architecture Code',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Recommended folder structure, API contract, and environment template for the capstone app.',
            content: `capstone-app/
├── frontend/src/{api,components,context,pages}
├── backend/src/{config,middleware,models,routes}
├── .env.example
└── README.md

Key API Endpoints:
POST /api/auth/register | POST /api/auth/login
GET  /api/listings      | POST /api/listings (Auth)
POST /api/actions       | GET  /api/my-history (Auth)`,
          },
        ],
      },
    ],
  },

  // =========================================================================
  // COURSE 3: MACHINE LEARNING (Instructor: Dr. Geeta - ML)
  // =========================================================================
  {
    code: 'ML101',
    title: 'Machine Learning',
    description:
      'Hands-on Machine Learning covering supervised/unsupervised algorithms, Python scientific stack, preprocessing, feature evaluation, deployment basics, and an end-to-end ML project.',
    category: 'Machine Learning & AI',
    duration: '12 Weeks',
    instructorKey: 'geeta',
    modules: [
      {
        module_group: '1. ML Introduction and Types',
        topics: ['ML introduction and types'],
        videoTitle: 'Machine Learning Introduction & Types (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=Gv9_4yMHFhI',
        materials: [
          {
            title: 'ML Introduction & Types Deck (PPT)',
            material_type: 'PPT',
            generatePdf: true,
            description: 'Slides contrasting Supervised, Unsupervised, Semi-supervised, and Reinforcement Learning with real-world examples.',
            external_url: 'https://scikit-learn.org/stable/getting_started.html',
            content: `What is Machine Learning?
Algorithms that learn patterns directly from historical data to make predictions or decisions without explicit rule coding.

Main Types of ML:
- Supervised Learning: Labeled data (Regression -> continuous price; Classification -> spam/not-spam).
- Unsupervised Learning: Unlabeled data (Clustering -> customer segments; Dimensionality Reduction -> PCA).
- Reinforcement Learning: Agent learns optimal actions via environment rewards and penalties.

ML Workflow:
Problem Definition -> Data Collection -> Cleaning & EDA -> Feature Engineering -> Model Training -> Evaluation -> Deployment.`,
          },
          {
            title: 'ML Fundamentals Video Lecture',
            material_type: 'VIDEO',
            description: 'Introductory lecture on AI vs ML vs Deep Learning and real industry applications.',
            external_url: 'https://www.youtube.com/watch?v=Gv9_4yMHFhI',
            content: 'Covers AI/ML/DL taxonomy, bias-variance intuition, and train/test splits.',
          },
        ],
      },
      {
        module_group: '2. Python for ML',
        topics: ['Python for ML'],
        videoTitle: 'Python Programming for Machine Learning (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=kqtD5dpn9C8',
        materials: [
          {
            title: 'Python for ML Starter Notebook (.ipynb)',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Python notebook cells covering list comprehensions, lambda functions, virtual envs, and OOP for ML pipelines.',
            content: `# Python for ML Notebook
# Cell 1: List & Dict Comprehensions
squares = [x**2 for x in range(1, 11) if x % 2 == 0]
weights = {f"f{i}": round(0.1 * i, 2) for i in range(1, 5)}
print("Even squares:", squares)
print("Feature weights:", weights)

# Cell 2: Lambda & Sorting
models = [("LogReg", 0.84), ("RandomForest", 0.91), ("KNN", 0.79)]
ranked = sorted(models, key=lambda m: m[1], reverse=True)
print("Ranked models:", ranked)`,
          },
          {
            title: 'Python for ML Cheat Sheet (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'Compact PDF reference of core Python syntax and libraries (NumPy, Pandas, Scikit-Learn, Matplotlib).',
            external_url: 'https://docs.python.org/3/tutorial/',
            content: `Essential Python for ML:
- Data Structures: list, tuple, dict, set.
- Functional Helpers: zip(), enumerate(), map(), filter(), lambda.
- Environment Setup: python -m venv .venv && pip install numpy pandas scikit-learn matplotlib seaborn jupyter.`,
          },
        ],
      },
      {
        module_group: '3. NumPy and Pandas',
        topics: ['NumPy and Pandas'],
        videoTitle: 'NumPy & Pandas Complete Guide (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=vmEHCJofslg',
        materials: [
          {
            title: 'NumPy & Pandas Reference Notes (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'PDF covering vectorized ndarray operations, broadcasting, DataFrame indexing (loc/iloc), groupby, and merges.',
            external_url: 'https://pandas.pydata.org/docs/user_guide/index.html',
            content: `NumPy Highlights:
Vectorized ndarray arithmetic, shape/reshape, broadcasting, np.mean(), np.std(), np.dot().

Pandas Highlights:
Series (1D) & DataFrame (2D labeled table).
- Selection: df.loc[row_label, col_name], df.iloc[0:5, 0:3].
- Cleaning: df.isna().sum(), df.fillna(), df.drop_duplicates().
- Analytics: df.groupby('dept')['score'].agg(['mean', 'max']), pd.merge().`,
          },
          {
            title: 'NumPy & Pandas Practice Notebook',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Interactive notebook code covering matrix operations, DataFrame filtering, and groupby aggregations.',
            content: `import numpy as np
import pandas as pd

X = np.array([[1, 2], [3, 4], [5, 6]])
print("Column means:", X.mean(axis=0))

df = pd.DataFrame({'student': ['Abhinav','Shyam','Ananya','Ashwini'], 'score': [88, 72, 94, 65]})
print(df.describe())`,
          },
        ],
      },
      {
        module_group: '4. Data Preprocessing',
        topics: ['Data preprocessing'],
        videoTitle: 'Data Preprocessing with Scikit-Learn (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=0xVqLJe9_CY',
        materials: [
          {
            title: 'Practical Preprocessing Dataset (CSV)',
            material_type: 'PRACTICE',
            ext: '.csv',
            mimeType: 'text/csv',
            description: 'Realistic CSV dataset containing missing values, mixed categories, and unscaled numeric features for practice.',
            content: `student_id,age,study_hours,attendance_pct,department,passed
101,20,4.5,88,AIML,Yes
102,21,,62,CSE,No
103,19,6.0,95,AIML,Yes
104,22,2.0,55,IT,No
105,,5.0,84,CSE,Yes
106,20,1.5,48,AIML,No
107,21,6.5,92,IT,Yes
108,20,3.2,71,CSE,Yes`,
          },
          {
            title: 'Feature Scaling & Encoding Notes (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'PDF on imputation, One-Hot Encoding, StandardScaler vs MinMaxScaler, and preventing data leakage.',
            external_url: 'https://scikit-learn.org/stable/modules/preprocessing.html',
            content: `Preprocessing Pipeline:
1. Missing Values: SimpleImputer (mean/median for numeric, most_frequent for categorical).
2. Categorical Encoding: OneHotEncoder for nominal, OrdinalEncoder for ordered categories.
3. Scaling: StandardScaler (z-score) for SVM/KNN/Logistic; MinMaxScaler [0,1] for neural nets.
4. Train/Test Split FIRST: Fit transformers ONLY on X_train, then transform X_test to avoid leakage!`,
          },
        ],
      },
      {
        module_group: '5. Linear Regression',
        topics: ['Linear Regression'],
        videoTitle: 'Linear Regression Intuition & Math (StatQuest)',
        videoUrl: 'https://www.youtube.com/watch?v=nk2CQITm_eo',
        materials: [
          {
            title: 'Linear Regression Notes (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'Notes covering OLS cost function (MSE), gradient descent updates, R², and Ridge/Lasso regularization.',
            external_url: 'https://scikit-learn.org/stable/modules/linear_model.html',
            content: `Hypothesis: y_hat = w0 + w1*x1 + ... + wn*xn
Cost Function (MSE): J(w) = (1/m) * sum((y_hat - y)^2)
Optimization: Gradient Descent iteratively moves weights opposite the gradient until convergence.
Regularization:
- Ridge (L2): Shrinks large coefficients smoothly.
- Lasso (L1): Drives weak feature coefficients to zero (feature selection).
Metrics: MAE, MSE, RMSE, R-squared.`,
          },
          {
            title: 'Linear Regression Python Code',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Complete scikit-learn LinearRegression training, prediction, and RMSE/R2 evaluation script.',
            content: `from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_squared_error, r2_score
import numpy as np

X = np.array([[1],[2],[3],[4],[5]])
y = np.array([45, 55, 65, 76, 88])
model = LinearRegression().fit(X, y)
preds = model.predict(X)
print("Slope:", model.coef_[0], "Intercept:", model.intercept_)
print("RMSE:", mean_squared_error(y, preds) ** 0.5, "R2:", r2_score(y, preds))`,
          },
        ],
      },
      {
        module_group: '6. Logistic Regression',
        topics: ['Logistic Regression'],
        videoTitle: 'Logistic Regression Explained Clearly (StatQuest)',
        videoUrl: 'https://www.youtube.com/watch?v=yIYKR4sgzI8',
        materials: [
          {
            title: 'Logistic Regression Slides (PPT)',
            material_type: 'PPT',
            generatePdf: true,
            description: 'Slides explaining sigmoid function, log-odds, binary cross-entropy loss, and classification threshold tuning.',
            external_url: 'https://scikit-learn.org/stable/modules/generated/sklearn.linear_model.LogisticRegression.html',
            content: `Why Not Linear Regression for Classification?
Predictions are unbounded and sensitive to outliers.

Sigmoid Function:
sigma(z) = 1 / (1 + e^(-z)) maps linear score z into probability [0, 1].
Decision Boundary: Predict class 1 if P(y=1|x) >= threshold (default 0.5).

Loss Function:
Binary Cross-Entropy (Log Loss) penalizes confident wrong predictions strongly.`,
          },
          {
            title: 'Logistic Regression Python Code',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Sample classification pipeline using StandardScaler + LogisticRegression + classification report.',
            content: `from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report

clf = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))
# clf.fit(X_train, y_train)
# print(classification_report(y_test, clf.predict(X_test)))`,
          },
        ],
      },
      {
        module_group: '7. Decision Trees and Random Forest',
        topics: ['Decision Trees and Random Forest'],
        videoTitle: 'Decision Trees & Random Forest (StatQuest)',
        videoUrl: 'https://www.youtube.com/watch?v=J4Wdy0Wc_xQ',
        materials: [
          {
            title: 'Decision Trees & Random Forest Guide (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'PDF covering Gini impurity, Entropy/Information Gain, pruning, bagging, and Random Forest feature importance.',
            external_url: 'https://scikit-learn.org/stable/modules/ensemble.html',
            content: `Decision Trees:
Recursively split features to maximize node purity using Gini Impurity or Entropy (Information Gain).
Prone to overfitting without max_depth or min_samples_leaf constraints.

Random Forest (Bagging Ensemble):
Trains many decorrelated decision trees on bootstrap samples and random feature subsets.
Combines outputs via majority vote (classification) or average (regression) to slash variance!`,
          },
          {
            title: 'Trees & Random Forest Notebook',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Python notebook comparing single DecisionTree vs RandomForestClassifier accuracy and feature importances.',
            content: `from sklearn.datasets import load_iris
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier

X, y = load_iris(return_X_y=True)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=42)
rf = RandomForestClassifier(n_estimators=150, random_state=42).fit(X_tr, y_tr)
print("RF Accuracy:", rf.score(X_te, y_te))`,
          },
        ],
      },
      {
        module_group: '8. KNN and SVM',
        topics: ['KNN and SVM'],
        videoTitle: 'Support Vector Machines & KNN Explained (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=efR1C6CvhmE',
        materials: [
          {
            title: 'KNN & SVM Conceptual Notes (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'Notes comparing lazy distance-based KNN and maximum-margin kernel SVM classifiers.',
            external_url: 'https://scikit-learn.org/stable/modules/svm.html',
            content: `K-Nearest Neighbors (KNN):
Non-parametric lazy learner: stores training data and classifies by majority label of K closest points (Euclidean/Manhattan).
Crucial: Scale features first! Tune K with cross-validation.

Support Vector Machine (SVM):
Finds the separating hyperplane maximizing the margin to the nearest support vectors.
Kernel Trick (RBF, Polynomial) projects non-linear data into higher dimensions implicitly.`,
          },
          {
            title: 'KNN & SVM Practice Exercises',
            material_type: 'PRACTICE',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Lab exercises tuning K in KNN and C/gamma hyperparameters in RBF SVM with GridSearchCV.',
            content: `KNN & SVM Exercises:
1. Evaluate KNN for K = 1, 3, 5, 7, 11 with and without StandardScaler.
2. Plot validation accuracy vs K to spot overfitting (low K) and underfitting (high K).
3. Train SVC with linear vs rbf kernels and compare F1-scores.
4. Use GridSearchCV to tune C=[0.1,1,10] and gamma=['scale',0.01,0.1].`,
          },
        ],
      },
      {
        module_group: '9. Clustering and K-Means',
        topics: ['Clustering and K-Means'],
        videoTitle: 'K-Means Clustering Explained (StatQuest)',
        videoUrl: 'https://www.youtube.com/watch?v=4b5d3muPQmA',
        materials: [
          {
            title: 'K-Means Customer Segmentation Dataset (CSV)',
            material_type: 'PRACTICE',
            ext: '.csv',
            mimeType: 'text/csv',
            description: 'Sample customer income & spending score dataset for K-Means clustering and Elbow method analysis.',
            content: `customer_id,annual_income_k,spending_score
1,15,39
2,16,81
3,19,6
4,45,52
5,48,49
6,75,88
7,78,16
8,82,91
9,86,14
10,49,54`,
          },
          {
            title: 'K-Means & Elbow Method Notebook',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Notebook computing WCSS inertia across K=1..8 and Silhouette Score for optimal clusters.',
            content: `from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score

# inertias = []
# for k in range(2, 7):
#   km = KMeans(n_clusters=k, n_init='auto', random_state=42).fit(X_scaled)
#   inertias.append(km.inertia_)
#   print(k, "silhouette:", silhouette_score(X_scaled, km.labels_))`,
          },
        ],
      },
      {
        module_group: '10. Model Evaluation',
        topics: ['Model evaluation'],
        videoTitle: 'Confusion Matrix, ROC-AUC & Cross Validation (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=Kdsp6soqA7o',
        materials: [
          {
            title: 'Model Evaluation Metrics Guide (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'PDF covering Confusion Matrix, Accuracy, Precision, Recall, F1, ROC-AUC, and Stratified K-Fold CV.',
            external_url: 'https://scikit-learn.org/stable/modules/model_evaluation.html',
            content: `Classification Metrics:
- Accuracy: (TP+TN) / Total (misleading on imbalanced datasets!).
- Precision: TP / (TP+FP) — minimizes false alarms.
- Recall: TP / (TP+FN) — minimizes missed positives (e.g., medical diagnosis).
- F1-Score: Harmonic mean of Precision and Recall.
- ROC-AUC: Threshold-independent ranking quality (1.0 = perfect, 0.5 = random).

Validation Strategy:
Use StratifiedKFold cross-validation to get reliable mean +/- std scores without luck of a single split.`,
          },
          {
            title: 'Model Evaluation Exercises',
            material_type: 'PRACTICE',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Exercises evaluating imbalanced classifiers and selecting optimal probability thresholds.',
            content: `Model Evaluation Exercises:
1. Build a confusion matrix manually and verify TP, TN, FP, FN.
2. Compare Accuracy vs F1-score on a 95%/5% imbalanced fraud dataset.
3. Run 5-fold StratifiedKFold cross-validation across 3 models.
4. Plot Precision-Recall and ROC curves and pick the best threshold.`,
          },
        ],
      },
      {
        module_group: '11. Model Deployment Basics',
        topics: ['Model deployment basics'],
        videoTitle: 'Deploy ML Models with FastAPI & Streamlit (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=b5F667g1yCk',
        materials: [
          {
            title: 'ML Model Deployment Video Tutorial',
            material_type: 'VIDEO',
            description: 'End-to-end video demonstrating saving models with joblib, serving predictions via FastAPI, and UI with Streamlit.',
            external_url: 'https://www.youtube.com/watch?v=b5F667g1yCk',
            content: 'Covers model serialization, REST inference endpoint, Docker packaging, and monitoring drift.',
          },
          {
            title: 'ML Deployment Guide (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'PDF checklist for serializing pipelines, REST API validation, versioning, and monitoring live predictions.',
            external_url: 'https://fastapi.tiangolo.com/',
            content: `Deployment Architecture:
1. Save complete Scikit-Learn Pipeline (preprocessor + model) via joblib.dump(pipe, 'model.joblib').
2. Load model ONCE at API startup inside FastAPI / Flask server.
3. Validate incoming JSON features strictly using Pydantic schema.
4. Return prediction + confidence + model_version.
5. Containerize with Dockerfile and monitor latency & input feature drift.`,
          },
        ],
      },
      {
        module_group: '12. ML Project',
        topics: ['ML project'],
        videoTitle: 'End-to-End Machine Learning Project Walkthrough (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=fiz1ORTBGpY',
        materials: [
          {
            title: 'Student Performance Prediction Dataset (CSV)',
            material_type: 'PRACTICE',
            ext: '.csv',
            mimeType: 'text/csv',
            description: 'Capstone dataset for predicting student exam outcome and score regression.',
            content: `study_hours,attendance,previous_score,assignments_done,final_score,passed
5.5,90,78,9,84,1
2.0,60,48,4,42,0
6.8,95,88,10,92,1
3.5,72,61,6,63,1
1.5,52,44,3,38,0
4.8,84,74,8,77,1
7.2,96,91,10,95,1
2.8,68,52,5,49,0`,
          },
          {
            title: 'End-to-End ML Project Source Code',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Modular train.py pipeline combining preprocessing, RandomForest tuning, evaluation, and joblib saving.',
            content: `# train.py - End-to-End ML Capstone
import joblib, pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report

# df = pd.read_csv('student_performance.csv')
# X, y = df.drop(['final_score','passed'], axis=1), df['passed']
# X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
# pipe = Pipeline([('scaler', StandardScaler()), ('clf', RandomForestClassifier(random_state=42))])
# pipe.fit(X_tr, y_tr)
# joblib.dump(pipe, 'student_outcome_model.joblib')`,
          },
        ],
      },
    ],
  },

  // =========================================================================
  // COURSE 4: DATA ANALYTICS AND SCIENCE (Instructor: Dr. Geeta - ML)
  // =========================================================================
  {
    code: 'DS101',
    title: 'Data Analytics and Science',
    description:
      'Applied Data Analytics & Data Science curriculum covering Python, NumPy, Pandas, Data Cleaning, Statistics, Matplotlib/Seaborn, EDA, Power BI, Tableau, Business Insights, and a capstone analytics report.',
    category: 'Data Science & Analytics',
    duration: '12 Weeks',
    instructorKey: 'geeta',
    modules: [
      {
        module_group: '1. Introduction to Data Science',
        topics: ['Introduction to Data Science'],
        videoTitle: 'Data Science & Analytics Roadmap (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=ua-CiDNNj30',
        materials: [
          {
            title: 'Introduction to Data Science Slides (PPT)',
            material_type: 'PPT',
            generatePdf: true,
            description: 'Slides outlining the data lifecycle, BI vs Analytics vs Data Science roles, and industry use cases.',
            external_url: 'https://www.ibm.com/topics/data-science',
            content: `Data Lifecycle:
Collect -> Store -> Clean -> Explore (EDA) -> Analyze / Model -> Visualize -> Communicate Business Insights.

Role Comparison:
- Data Analyst: SQL, Excel, Power BI/Tableau dashboards, KPI tracking & diagnostic insights.
- Data Scientist: Statistical modeling, A/B testing, predictive ML & experimentation.
- Data Engineer: ETL/ELT pipelines, data warehouses, reliability & scale.`,
          },
          {
            title: 'Intro to Data Science Video Guide',
            material_type: 'VIDEO',
            description: 'Overview video explaining real-world analytics workflows and toolchains.',
            external_url: 'https://www.youtube.com/watch?v=ua-CiDNNj30',
            content: 'Covers analytics maturity curve: descriptive, diagnostic, predictive, prescriptive.',
          },
        ],
      },
      {
        module_group: '2. Python for Data Science',
        topics: ['Python for Data Science'],
        videoTitle: 'Python for Data Analysis Full Course (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=r-uOLxNrNk8',
        materials: [
          {
            title: 'Python for Data Science Guide (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'PDF covering core Python data handling, CSV/JSON parsing, datetime operations, and clean functions.',
            external_url: 'https://docs.python.org/3/library/csv.html',
            content: `Core Python Skills for Analysts:
- Reading/writing CSV & JSON files using built-in csv/json modules and Pandas.
- String normalization (.strip(), .lower(), regex cleanup).
- Date/time parsing with datetime.strptime and timedelta.
- Writing reusable transformation functions with clear type hints.`,
          },
          {
            title: 'Python for Data Science Code Snippets',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Reusable Python utility functions for summarizing sales records and parsing dates.',
            content: `# sales_summary.py
from collections import defaultdict
records = [
  {'region': 'South', 'revenue': 45000},
  {'region': 'North', 'revenue': 32000},
  {'region': 'South', 'revenue': 51000},
]
totals = defaultdict(int)
for r in records:
  totals[r['region']] += r['revenue']
print(dict(totals))`,
          },
        ],
      },
      {
        module_group: '3. NumPy',
        topics: ['NumPy'],
        videoTitle: 'NumPy Complete Tutorial (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=QUT1VHiLmmI',
        materials: [
          {
            title: 'NumPy Arrays & Statistics Notebook',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Interactive NumPy notebook covering indexing, slicing, broadcasting, linear algebra, and percentiles.',
            content: `# NumPy Analytics Notebook
import numpy as np
sales = np.array([120, 145, 98, 210, 180, 165, 230])
print("Mean:", np.mean(sales), "Median:", np.median(sales))
print("Std Dev:", round(np.std(sales), 2), "90th Pct:", np.percentile(sales, 90))
print("Above avg days:", sales[sales > sales.mean()])`,
          },
          {
            title: 'NumPy Quick Reference (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'Compact PDF cheat sheet of ndarray creation, axis aggregations, reshaping, and random sampling.',
            external_url: 'https://numpy.org/doc/stable/user/absolute_beginners.html',
            content: `Key NumPy Functions:
Creation: np.array, np.zeros, np.ones, np.arange, np.linspace.
Aggregations: sum, mean, median, std, min, max, argmax (axis=0 columns, axis=1 rows).
Boolean Masking: Filter arrays fast without Python loops.`,
          },
        ],
      },
      {
        module_group: '4. Pandas',
        topics: ['Pandas'],
        videoTitle: 'Pandas DataFrames Tutorial (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=gtjxAH8uaP0',
        materials: [
          {
            title: 'Pandas Data Analysis Notebook',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Notebook demonstrating read_csv, filtering, groupby, pivot tables, merge, and rolling averages.',
            content: `# Pandas Analysis Notebook
import pandas as pd
# df = pd.read_csv('retail_sales.csv')
# regional = df.groupby('region')['sales'].agg(['count', 'sum', 'mean'])
# pivot = pd.pivot_table(df, values='sales', index='region', columns='category', aggfunc='sum', fill_value=0)
# print(regional, pivot)`,
          },
          {
            title: 'Retail Sales Sample Dataset (CSV)',
            material_type: 'PRACTICE',
            ext: '.csv',
            mimeType: 'text/csv',
            description: 'Sample retail orders CSV dataset ready for Pandas groupby and pivot table exercises.',
            content: `order_id,date,region,category,units,unit_price,sales
ORD01,2026-01-05,South,Electronics,2,15000,30000
ORD02,2026-01-06,North,Apparel,5,1200,6000
ORD03,2026-01-07,West,Home,3,2500,7500
ORD04,2026-01-08,South,Apparel,4,1500,6000
ORD05,2026-01-09,East,Electronics,1,22000,22000
ORD06,2026-01-10,North,Electronics,2,18000,36000`,
          },
        ],
      },
      {
        module_group: '5. Data Cleaning',
        topics: ['Data Cleaning'],
        videoTitle: 'Data Cleaning in Pandas Tutorial (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=bDhvCp3_lYw',
        materials: [
          {
            title: 'Data Cleaning Practical Worksheet',
            material_type: 'PRACTICE',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Step-by-step worksheet covering duplicates, missing imputation, outlier capping (IQR), and format standardization.',
            content: `Data Cleaning Checklist & Worksheet:
1. Audit shape, dtypes, df.isna().sum(), and df.duplicated().sum().
2. Standardize whitespace, casing, and phone/date formats.
3. Impute missing numeric values using median when skewed; drop rows only when safe.
4. Detect outliers with IQR rule: [Q1 - 1.5*IQR, Q3 + 1.5*IQR].
5. Validate business rules (no negative ages, valid end >= start dates).`,
          },
          {
            title: 'Data Quality & Cleaning Notes (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'PDF detailing common dirty-data failure modes and reproducible cleaning pipelines.',
            external_url: 'https://pandas.pydata.org/docs/user_guide/missing_data.html',
            content: `Why Data Cleaning Matters:
Analysts spend 60-80% of project time preparing reliable data. Garbage in = garbage out.
Key Pandas Tools:
drop_duplicates(), fillna(), interpolate(), str.strip(), pd.to_datetime(errors='coerce'), clip(), astype().`,
          },
        ],
      },
      {
        module_group: '6. Statistics and Probability',
        topics: ['Statistics and Probability'],
        videoTitle: 'Statistics Fundamentals for Data Science (StatQuest)',
        videoUrl: 'https://www.youtube.com/watch?v=qBigTkBLU6g',
        materials: [
          {
            title: 'Statistics & Probability Notes (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'PDF covering central tendency, dispersion, Bayes theorem, distributions, confidence intervals, and hypothesis tests.',
            external_url: 'https://www.khanacademy.org/math/statistics-probability',
            content: `Descriptive Statistics:
Mean, Median, Mode, Variance, Standard Deviation, Skewness, Quartiles & IQR.

Probability Basics:
Conditional probability P(A|B), Bayes' Theorem, Normal/Binomial/Poisson distributions.

Inferential Statistics:
- Central Limit Theorem (sample means approach Normal distribution).
- Null vs Alternative Hypothesis, p-value (< 0.05 significance), Type I vs Type II errors.
- t-test, Chi-square test, ANOVA, and Pearson/Spearman correlation.`,
          },
          {
            title: 'Hypothesis Testing & A/B Tests Slides (PPT)',
            material_type: 'PPT',
            generatePdf: true,
            description: 'Slide deck illustrating p-values, statistical power, and real-world A/B experiment interpretation.',
            external_url: 'https://www.statquest.org/',
            content: `A/B Testing Blueprint:
1. Define primary metric & guardrail metrics before running.
2. State H0 (no difference) and H1 (treatment improves metric).
3. Calculate required sample size for 80% power at alpha = 0.05.
4. Check statistical significance AND practical business impact.`,
          },
        ],
      },
      {
        module_group: '7. Data Visualization',
        topics: ['Data Visualization'],
        videoTitle: 'Matplotlib & Seaborn Data Visualization (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=6GUZXDef2U0',
        materials: [
          {
            title: 'Matplotlib & Seaborn Exercises Sheet',
            material_type: 'PRACTICE',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Hands-on plotting tasks: line trends, bar charts, boxplots, histograms, scatter plots, and correlation heatmaps.',
            content: `Matplotlib & Seaborn Lab Exercises:
1. Plot monthly revenue trend using sns.lineplot() with labeled axes and grid.
2. Create a horizontal bar chart ranking top 10 products.
3. Compare score distributions across courses using sns.boxplot().
4. Visualize correlation matrix using sns.heatmap(corr, annot=True, cmap='coolwarm').
5. Design a 2x2 Matplotlib dashboard subplot summarizing KPIs cleanly.`,
          },
          {
            title: 'Visual Storytelling Best Practices (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'Guide to picking the right chart, color accessibility, reducing chartjunk, and highlighting takeaways.',
            external_url: 'https://seaborn.pydata.org/tutorial.html',
            content: `Choosing the Right Chart:
- Comparison -> Bar / Column Chart.
- Trend over time -> Line Chart.
- Distribution -> Histogram / Boxplot / Violin plot.
- Relationship -> Scatter Plot / Bubble Chart.
- Part-to-Whole -> Stacked Bar (prefer over cluttered pie charts).`,
          },
        ],
      },
      {
        module_group: '8. Exploratory Data Analysis',
        topics: ['Exploratory Data Analysis'],
        videoTitle: 'Complete EDA Walkthrough in Python (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=xi0vhXFPegw',
        materials: [
          {
            title: 'EDA Practice Dataset (CSV)',
            material_type: 'PRACTICE',
            ext: '.csv',
            mimeType: 'text/csv',
            description: 'Student engagement & performance CSV dataset for univariate, bivariate, and multivariate EDA.',
            content: `student_id,dept,study_hrs,videos_watched,quiz_avg,final_pct
S01,CSE,6.2,18,86,88
S02,IT,3.1,8,58,61
S03,AIML,7.0,22,92,94
S04,CSE,2.2,5,44,46
S05,IT,5.0,15,76,79
S06,AIML,4.1,12,68,71
S07,CSE,6.8,20,89,91
S08,IT,1.9,4,39,42`,
          },
          {
            title: 'Exploratory Data Analysis Notebook',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Structured EDA notebook template performing profiling, outlier checks, correlations, and insight logging.',
            content: `# EDA Template Notebook
# 1. df.info(), df.describe(include='all'), missing value %, duplicate check
# 2. Univariate: histograms + value_counts()
# 3. Bivariate: scatterplots (study_hrs vs final_pct), boxplots (dept vs final_pct)
# 4. Multivariate: correlation heatmap + pairplot
# 5. Log top 5 actionable hypotheses for modeling or executive report`,
          },
        ],
      },
      {
        module_group: '9. Power BI',
        topics: ['Power BI'],
        videoTitle: 'Power BI Full Course for Beginners (Alex The Analyst)',
        videoUrl: 'https://www.youtube.com/watch?v=AGrl-H87pRU',
        materials: [
          {
            title: 'Power BI Dashboarding Video Tutorial',
            material_type: 'VIDEO',
            description: 'Complete walkthrough of Power Query ETL, Star Schema modeling, DAX measures, slicers, and executive dashboards.',
            external_url: 'https://www.youtube.com/watch?v=AGrl-H87pRU',
            content: 'Covers importing CSV/SQL, transforming columns in Power Query, writing DAX CALCULATE/SUMX, and interactive visuals.',
          },
          {
            title: 'Power BI Sample Sales Dataset (CSV)',
            material_type: 'PRACTICE',
            ext: '.csv',
            mimeType: 'text/csv',
            description: 'Ready-to-import Power BI dataset with dates, regions, segments, revenue, cost, and profit margin.',
            content: `date,region,segment,product,revenue,cost,profit
2026-01-01,South,Enterprise,Cloud Suite,120000,72000,48000
2026-01-08,North,SMB,Analytics Pro,45000,25000,20000
2026-01-15,West,Enterprise,AI Copilot,160000,90000,70000
2026-01-22,East,Consumer,Starter Plan,18000,11000,7000
2026-02-01,South,SMB,Analytics Pro,52000,28000,24000`,
          },
        ],
      },
      {
        module_group: '10. Tableau',
        topics: ['Tableau'],
        videoTitle: 'Tableau Full Course for Beginners (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=TPMlZxRRaBQ',
        materials: [
          {
            title: 'Tableau Visual Analytics Video Course',
            material_type: 'VIDEO',
            description: 'Learn dimensions vs measures, calculated fields, LOD expressions, filters, parameters, and storyboards in Tableau.',
            external_url: 'https://www.youtube.com/watch?v=TPMlZxRRaBQ',
            content: 'Builds an interactive KPI dashboard with map, trend line, and dynamic parameter switcher.',
          },
          {
            title: 'Tableau Practice Workbook Guide & Data',
            material_type: 'PRACTICE',
            ext: '.csv',
            mimeType: 'text/csv',
            description: 'Practice dataset and calculated field prompts for building a regional executive Tableau dashboard.',
            content: `quarter,region,channel,orders,revenue,returns
Q1,South,Online,320,480000,14
Q1,North,Retail,210,315000,9
Q2,South,Online,390,585000,18
Q2,West,Partner,165,297000,6
Q3,East,Online,280,420000,11
Q3,North,Retail,245,367500,8`,
          },
        ],
      },
      {
        module_group: '11. Business Insights',
        topics: ['Business Insights'],
        videoTitle: 'Data Storytelling & Business Insights (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=8EMW7io4rSI',
        materials: [
          {
            title: 'Business Insights Case Studies (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'Three real-world analytics case studies: Churn Reduction, Retail Basket Growth, and Student Retention.',
            external_url: 'https://hbr.org/topic/subject/analytics-and-data-science',
            content: `Case Study 1 - Telecom Churn Reduction:
Observation: Customers on month-to-month plans with >3 support tickets churn at 41%.
Recommendation: Proactive retention outreach + annual bundle discount cuts churn by 18%.

Case Study 2 - E-Commerce Conversion Drop:
Observation: Mobile checkout abandonment spiked on step 2 due to forced account creation.
Recommendation: Add guest checkout -> conversion lifted +12.4%.

Case Study 3 - Academic Early Warning:
Observation: Students scoring <50% on Module 1 & 2 quizzes show high course failure risk.
Recommendation: Trigger targeted topic notes & practice MCQs automatically.`,
          },
          {
            title: 'Executive Recommendation Framework',
            material_type: 'NOTES',
            ext: '.txt',
            mimeType: 'text/plain',
            description: 'Structured SCQA (Situation, Complication, Question, Answer) framework for presenting data insights.',
            content: `Executive Storytelling Template (SCQA):
- Situation: Current baseline KPI and context.
- Complication: What anomaly, drop, or opportunity appeared in the data?
- Question: What decision must leadership make?
- Answer: Quantified recommendation + expected ROI + next-step owners + risks.`,
          },
        ],
      },
      {
        module_group: '12. Data Analytics Project',
        topics: ['Data Analytics Project'],
        videoTitle: 'End-to-End Data Analytics Portfolio Project (Video)',
        videoUrl: 'https://www.youtube.com/watch?v=rGx1QNdYzvs',
        materials: [
          {
            title: 'Data Analytics Capstone Dataset (CSV)',
            material_type: 'PRACTICE',
            ext: '.csv',
            mimeType: 'text/csv',
            description: 'Complete multi-dimension analytics dataset covering revenue, marketing spend, regions, and retention.',
            content: `month,region,channel,ad_spend,leads,customers,revenue,churn_rate
2026-01,South,Search,25000,410,52,260000,0.04
2026-01,North,Social,18000,340,34,153000,0.06
2026-02,South,Search,28000,460,61,305000,0.03
2026-02,West,Email,12000,290,48,216000,0.02
2026-03,East,Social,20000,380,41,184500,0.05
2026-03,North,Search,30000,490,64,320000,0.04`,
          },
          {
            title: 'Data Analytics Capstone Report Template (PDF)',
            material_type: 'PDF',
            generatePdf: true,
            description: 'Formal executive analytics report template covering problem framing, cleaning log, KPIs, visuals, and recommendations.',
            external_url: 'https://www.tableau.com/learn/whitepapers/guide-to-data-storytelling',
            content: `Capstone Analytics Report Structure:
1. Executive Summary (3-5 bullet takeaways + top quantified recommendation).
2. Business Objective & Dataset Dictionary.
3. Data Cleaning & Validation Log (missing, duplicates, outliers handled).
4. Exploratory Analysis & Key Charts (Matplotlib/Seaborn/Power BI/Tableau).
5. Statistical Findings & Segment Insights.
6. Actionable Recommendations, Expected Impact & Limitations.`,
          },
        ],
      },
    ],
  },
];
