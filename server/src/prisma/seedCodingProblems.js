export const DEFAULT_CODING_PROBLEMS = [
  {
    slug: 'two-sum',
    title: 'Two Sum',
    difficulty: 'BEGINNER',
    category: 'Arrays & Hashing',
    supportedLanguages: ['python', 'javascript', 'java', 'cpp'],
    constraints: [
      '2 <= nums.length <= 10^4',
      '-10^9 <= nums[i] <= 10^9',
      'Only one valid answer exists.',
      'Input format (stdin): first line N and target, second line N space-separated integers. Print 0-based indices separated by space.',
    ],
    sampleTestCases: [
      { input: '4 9\n2 7 11 15', expectedOutput: '0 1' },
      { input: '3 6\n3 2 4', expectedOutput: '1 2' },
    ],
    hiddenTestCases: [
      { input: '2 6\n3 3', expectedOutput: '0 1' },
      { input: '5 0\n-3 4 3 90 1', expectedOutput: '0 2' },
      { input: '4 10\n1 5 5 8', expectedOutput: '1 2' },
    ],
    description:
      'Given an array of integers `nums` and an integer `target`, print the 0-based indices of the two numbers such that they add up to `target`.\n\nRead N and target from the first line of standard input, and the N integers from the second line. Print the two indices separated by a single space.',
    starterCode: {
      python: `import sys

def solve():
    data = sys.stdin.read().strip().split()
    if not data:
        return
    # TODO: parse n, target, nums and print the two 0-based indices separated by a space
    pass

if __name__ == "__main__":
    solve()
`,
      javascript: `const fs = require('fs');

function solve() {
  const input = fs.readFileSync(0, 'utf8').trim();
  if (!input) return;
  // TODO: parse n, target, nums and print the two 0-based indices separated by a space
}

solve();
`,
      java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (!sc.hasNextInt()) return;
        // TODO: read n, target, nums and print the two 0-based indices separated by a space
    }
}
`,
      cpp: `#include <iostream>
using namespace std;

int main() {
    // TODO: read n, target, nums and print the two 0-based indices separated by a space
    return 0;
}
`,
    },
  },
  {
    slug: 'valid-parentheses',
    title: 'Valid Parentheses',
    difficulty: 'BEGINNER',
    category: 'Stack',
    supportedLanguages: ['python', 'javascript', 'java', 'cpp'],
    constraints: [
      '1 <= s.length <= 10^4',
      's consists of parentheses only: ()[]{}',
      'Print true or false.',
    ],
    sampleTestCases: [
      { input: '()[]{}', expectedOutput: 'true' },
      { input: '(]', expectedOutput: 'false' },
    ],
    hiddenTestCases: [
      { input: '([{}])', expectedOutput: 'true' },
      { input: '(((', expectedOutput: 'false' },
      { input: '([)]', expectedOutput: 'false' },
    ],
    description:
      'Given a string `s` containing just the characters `(`, `)`, `{`, `}`, `[` and `]`, determine if the input string is valid.\n\nPrint `true` if valid, otherwise `false`.',
    starterCode: {
      python: `import sys

def solve():
    s = sys.stdin.read().strip()
    # TODO: print "true" if s has valid parentheses, otherwise "false"
    pass

if __name__ == "__main__":
    solve()
`,
      javascript: `const fs = require('fs');

function solve() {
  const s = fs.readFileSync(0, 'utf8').trim();
  // TODO: print "true" if s has valid parentheses, otherwise "false"
}

solve();
`,
      java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String s = sc.hasNext() ? sc.next() : "";
        // TODO: print "true" if s has valid parentheses, otherwise "false"
    }
}
`,
      cpp: `#include <iostream>
#include <string>
using namespace std;

int main() {
    string s;
    if (!(cin >> s)) return 0;
    // TODO: print "true" if s has valid parentheses, otherwise "false"
    return 0;
}
`,
    },
  },
  {
    slug: 'maximum-subarray',
    title: 'Maximum Subarray',
    difficulty: 'INTERMEDIATE',
    category: 'Dynamic Programming',
    supportedLanguages: ['python', 'javascript', 'java', 'cpp'],
    constraints: [
      '1 <= nums.length <= 10^5',
      '-10^4 <= nums[i] <= 10^4',
      'Input: first line N, second line N integers. Print the maximum sum.',
    ],
    sampleTestCases: [
      { input: '9\n-2 1 -3 4 -1 2 1 -5 4', expectedOutput: '6' },
      { input: '1\n1', expectedOutput: '1' },
    ],
    hiddenTestCases: [
      { input: '5\n5 4 -1 7 8', expectedOutput: '23' },
      { input: '3\n-3 -2 -1', expectedOutput: '-1' },
    ],
    description:
      'Given an integer array `nums`, find the contiguous subarray (containing at least one number) which has the largest sum and print its sum.',
    starterCode: {
      python: `import sys

def solve():
    data = sys.stdin.read().strip().split()
    if not data:
        return
    # TODO: read n and nums, then print the maximum contiguous subarray sum
    pass

if __name__ == "__main__":
    solve()
`,
      javascript: `const fs = require('fs');

function solve() {
  const input = fs.readFileSync(0, 'utf8').trim();
  if (!input) return;
  // TODO: read n and nums, then print the maximum contiguous subarray sum
}

solve();
`,
      java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (!sc.hasNextInt()) return;
        // TODO: read n and nums, then print the maximum contiguous subarray sum
    }
}
`,
      cpp: `#include <iostream>
using namespace std;

int main() {
    // TODO: read n and nums, then print the maximum contiguous subarray sum
    return 0;
}
`,
    },
  },
  {
    slug: 'merge-intervals',
    title: 'Merge Intervals',
    difficulty: 'ADVANCED',
    category: 'Sorting & Intervals',
    supportedLanguages: ['python', 'javascript', 'java', 'cpp'],
    constraints: [
      '1 <= intervals.length <= 10^4',
      'Input: first line N, followed by N lines of start end. Print each merged interval on a line.',
    ],
    sampleTestCases: [
      { input: '4\n1 3\n2 6\n8 10\n15 18', expectedOutput: '1 6\n8 10\n15 18' },
      { input: '2\n1 4\n4 5', expectedOutput: '1 5' },
    ],
    hiddenTestCases: [
      { input: '3\n1 10\n2 3\n4 5', expectedOutput: '1 10' },
      { input: '2\n6 8\n1 3', expectedOutput: '1 3\n6 8' },
    ],
    description:
      'Given an array of intervals `[start, end]`, merge all overlapping intervals and print the non-overlapping intervals sorted by start time, one per line as `start end`.',
    starterCode: {
      python: `import sys

def solve():
    lines = [line.strip() for line in sys.stdin.read().strip().splitlines() if line.strip()]
    if not lines:
        return
    # TODO: parse intervals, merge overlapping ones, and print each as "start end"
    pass

if __name__ == "__main__":
    solve()
`,
      javascript: `const fs = require('fs');

function solve() {
  const input = fs.readFileSync(0, 'utf8').trim();
  if (!input) return;
  // TODO: parse intervals, merge overlapping ones, and print each as "start end"
}

solve();
`,
      java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (!sc.hasNextInt()) return;
        // TODO: parse intervals, merge overlapping ones, and print each as "start end"
    }
}
`,
      cpp: `#include <iostream>
using namespace std;

int main() {
    // TODO: parse intervals, merge overlapping ones, and print each as "start end"
    return 0;
}
`,
    },
  },
];
