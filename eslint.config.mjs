// Deliberately small correctness baseline; no formatting or legacy warning dump.
export default [{ignores:['**/node_modules/**','**/.next/**','verification/**','.private/**','share/**','**/AGENTS.md']}, {
    files:['**/*.{js,mjs,cjs,jsx}'],
    languageOptions:{ecmaVersion:'latest',parserOptions:{ecmaFeatures:{jsx:true}}},
    rules:{'no-unreachable':'error','no-dupe-args':'error','no-dupe-keys':'error','no-duplicate-case':'error','no-sparse-arrays':'error','valid-typeof':'error','constructor-super':'error','no-unsafe-finally':'error','no-unexpected-multiline':'error'}
}];
