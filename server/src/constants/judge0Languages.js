export const SUPPORTED_LANGUAGES = {
  python: {
    id: 71,
    label: 'Python (3.8+)',
    monacoLang: 'python',
  },
  javascript: {
    id: 63,
    label: 'JavaScript (Node.js)',
    monacoLang: 'javascript',
  },
  java: {
    id: 62,
    label: 'Java (OpenJDK)',
    monacoLang: 'java',
  },
  cpp: {
    id: 54,
    label: 'C++ (GCC)',
    monacoLang: 'cpp',
  },
  typescript: {
    id: 74,
    label: 'TypeScript',
    monacoLang: 'typescript',
  },
  go: {
    id: 60,
    label: 'Go',
    monacoLang: 'go',
  },
};

export const SUPPORTED_LANGUAGE_KEYS = Object.keys(SUPPORTED_LANGUAGES);

export function getJudge0LanguageId(language) {
  return SUPPORTED_LANGUAGES[language]?.id || null;
}
