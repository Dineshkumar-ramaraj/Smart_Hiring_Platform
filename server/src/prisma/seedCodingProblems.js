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
    n, target = int(data[0]), int(data[1])
    nums = list(map(int, data[2:2 + n]))
    seen = {}
    for i, val in enumerate(nums):
        diff = target - val
        if diff in seen:
            print(f"{seen[diff]} {i}")
            return
        seen[val] = i

if __name__ == "__main__":
    solve()
`,
      javascript: `const fs = require('fs');

function solve() {
  const tokens = fs.readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);
  if (tokens.length < 2) return;
  const [n, target] = tokens;
  const nums = tokens.slice(2, 2 + n);
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const diff = target - nums[i];
    if (seen.has(diff)) {
      console.log(seen.get(diff) + ' ' + i);
      return;
    }
    seen.set(nums[i], i);
  }
}

solve();
`,
      java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (!sc.hasNextInt()) return;
        int n = sc.nextInt();
        int target = sc.nextInt();
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < n; i++) {
            int val = sc.nextInt();
            int diff = target - val;
            if (seen.containsKey(diff)) {
                System.out.println(seen.get(diff) + " " + i);
                return;
            }
            seen.put(val, i);
        }
    }
}
`,
      cpp: `#include <iostream>
#include <unordered_map>
using namespace std;

int main() {
    int n, target;
    if (!(cin >> n >> target)) return 0;
    unordered_map<int, int> seen;
    for (int i = 0; i < n; i++) {
        int val;
        cin >> val;
        int diff = target - val;
        if (seen.count(diff)) {
            cout << seen[diff] << " " << i << endl;
            return 0;
        }
        seen[val] = i;
    }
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

s = sys.stdin.read().strip()
stack = []
pairs = {')': '(', ']': '[', '}': '{'}
valid = True
for ch in s:
    if ch in '([{':
        stack.append(ch)
    elif not stack or stack.pop() != pairs.get(ch):
        valid = False
        break
print("true" if valid and not stack else "false")
`,
      javascript: `const fs = require('fs');
const s = fs.readFileSync(0, 'utf8').trim();
const stack = [];
const pairs = { ')': '(', ']': '[', '}': '{' };
let valid = true;
for (const ch of s) {
  if ('([{'.includes(ch)) stack.push(ch);
  else if (!stack.length || stack.pop() !== pairs[ch]) {
    valid = false;
    break;
  }
}
console.log(valid && stack.length === 0 ? 'true' : 'false');
`,
      java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String s = sc.hasNext() ? sc.next() : "";
        Deque<Character> stack = new ArrayDeque<>();
        for (char c : s.toCharArray()) {
            if (c == '(' || c == '[' || c == '{') stack.push(c);
            else {
                if (stack.isEmpty()) { System.out.println("false"); return; }
                char top = stack.pop();
                if ((c == ')' && top != '(') || (c == ']' && top != '[') || (c == '}' && top != '{')) {
                    System.out.println("false");
                    return;
                }
            }
        }
        System.out.println(stack.isEmpty() ? "true" : "false");
    }
}
`,
      cpp: `#include <iostream>
#include <stack>
#include <string>
using namespace std;

int main() {
    string s;
    cin >> s;
    stack<char> st;
    for (char c : s) {
        if (c == '(' || c == '[' || c == '{') st.push(c);
        else {
            if (st.empty()) { cout << "false" << endl; return 0; }
            char t = st.top(); st.pop();
            if ((c == ')' && t != '(') || (c == ']' && t != '[') || (c == '}' && t != '{')) {
                cout << "false" << endl; return 0;
            }
        }
    }
    cout << (st.empty() ? "true" : "false") << endl;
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
data = list(map(int, sys.stdin.read().strip().split()))
if data:
    nums = data[1:1 + data[0]]
    cur = best = nums[0]
    for x in nums[1:]:
        cur = max(x, cur + x)
        best = max(best, cur)
    print(best)
`,
      javascript: `const fs = require('fs');
const data = fs.readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);
if (data.length > 1) {
  const nums = data.slice(1, 1 + data[0]);
  let cur = nums[0], best = nums[0];
  for (let i = 1; i < nums.length; i++) {
    cur = Math.max(nums[i], cur + nums[i]);
    best = Math.max(best, cur);
  }
  console.log(best);
}
`,
      java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (!sc.hasNextInt()) return;
        int n = sc.nextInt();
        int cur = sc.nextInt();
        int best = cur;
        for (int i = 1; i < n; i++) {
            int x = sc.nextInt();
            cur = Math.max(x, cur + x);
            best = Math.max(best, cur);
        }
        System.out.println(best);
    }
}
`,
      cpp: `#include <iostream>
#include <algorithm>
using namespace std;

int main() {
    int n;
    if (!(cin >> n)) return 0;
    long long cur, best;
    cin >> cur;
    best = cur;
    for (int i = 1; i < n; i++) {
        long long x; cin >> x;
        cur = max(x, cur + x);
        best = max(best, cur);
    }
    cout << best << endl;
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
lines = [line.strip() for line in sys.stdin.read().strip().splitlines() if line.strip()]
if lines:
    n = int(lines[0])
    intervals = [list(map(int, lines[i + 1].split())) for i in range(n)]
    intervals.sort()
    merged = []
    for iv in intervals:
        if not merged or merged[-1][1] < iv[0]:
            merged.append(iv)
        else:
            merged[-1][1] = max(merged[-1][1], iv[1])
    for s, e in merged:
        print(f"{s} {e}")
`,
      javascript: `const fs = require('fs');
const lines = fs.readFileSync(0, 'utf8').trim().split(/\\r?\\n/).filter(Boolean);
if (lines.length) {
  const n = Number(lines[0]);
  const intervals = lines.slice(1, 1 + n).map((l) => l.trim().split(/\\s+/).map(Number));
  intervals.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const iv of intervals) {
    if (!merged.length || merged[merged.length - 1][1] < iv[0]) merged.push(iv);
    else merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], iv[1]);
  }
  console.log(merged.map(([s, e]) => s + ' ' + e).join('\\n'));
}
`,
      java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (!sc.hasNextInt()) return;
        int n = sc.nextInt();
        int[][] arr = new int[n][2];
        for (int i = 0; i < n; i++) {
            arr[i][0] = sc.nextInt();
            arr[i][1] = sc.nextInt();
        }
        Arrays.sort(arr, Comparator.comparingInt(a -> a[0]));
        List<int[]> merged = new ArrayList<>();
        for (int[] iv : arr) {
            if (merged.isEmpty() || merged.get(merged.size() - 1)[1] < iv[0]) merged.add(iv);
            else merged.get(merged.size() - 1)[1] = Math.max(merged.get(merged.size() - 1)[1], iv[1]);
        }
        for (int[] iv : merged) System.out.println(iv[0] + " " + iv[1]);
    }
}
`,
      cpp: `#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
    int n;
    if (!(cin >> n)) return 0;
    vector<pair<int, int>> arr(n);
    for (int i = 0; i < n; i++) cin >> arr[i].first >> arr[i].second;
    sort(arr.begin(), arr.end());
    vector<pair<int, int>> merged;
    for (auto &iv : arr) {
        if (merged.empty() || merged.back().second < iv.first) merged.push_back(iv);
        else merged.back().second = max(merged.back().second, iv.second);
    }
    for (auto &iv : merged) cout << iv.first << " " << iv.second << "\\n";
    return 0;
}
`,
    },
  },
];
