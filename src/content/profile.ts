/** Everything in the story after the last work. Facts come from your resume (December 2026) and your code. */
export const profile = {
  resume: '/Dhanwanth_DJ_Resume.pdf',
  code: [
    ['name', 'Dhanwanth DJ'],
    ['studies', 'B.Tech Computer Science and Business Systems'],
    ['college', 'Sri Eshwar College of Engineering'],
    ['years', '2024 to 2028'],
    ['cgpa', 8.04],
    ['based', 'Coimbatore, India'],
    ['builds', ['web apps', 'AI tools', 'games']],
    ['learning', 'how machines learn']
  ] as [string, string | number | string[]][],
  education: [
    { what: 'B.Tech, Computer Science and Business Systems', where: 'Sri Eshwar College of Engineering', when: '2024 to 2028', mark: 'CGPA 8.04' },
    { what: 'Higher secondary (HSC)', where: 'SSVM World School', when: '2023 to 2024', mark: '80.3%' },
    { what: 'Secondary (SSLC)', where: 'SSVM World School', when: '2021 to 2022', mark: '87.2%' }
  ],
  aiPath: [
    { tag: 'v1', title: 'A tiny GPT, by hand', text: 'Tensors, a character tokenizer, embeddings, attention, then the whole transformer in PyTorch: 4 layers, 4 heads, 128 dimensions.', chips: ['PyTorch', 'Self-attention', 'Training loop'] },
    { tag: 'v2', title: 'Better reading', text: 'Reading one character at a time only goes so far. For the next model I wrote the training for a byte-level BPE tokenizer with room for 8,000 tokens.', chips: ['BPE', 'Tokenizers', 'Next model'] },
    { tag: 'v3', title: 'JARVIS', text: 'A full assistant on my own computer: a 4B open model, speech in and out, memory, and search across my own documents.', chips: ['llama.cpp', 'RAG', 'Whisper', 'Tool use'], work: 'jarvis' }
  ],
  aiWork: [
    { work: 'skyguard-ai', method: 'Isolation Forest, LOF and One-Class SVM fused, explained with SHAP' },
    { work: 'ertmac-nwis', method: 'XGBoost risk models with an assistant that cites its records' },
    { work: 'diacare-ai', method: 'XGBoost on 21 health indicators, with explained results' },
    { work: 'stockai', method: 'Keras models that forecast the next seven days' },
    { work: 'floatchat', method: 'Generative AI over Argo ocean float data' },
    { work: 'personal-os', method: 'A Siamese neural network that unlocks the door by face' }
  ],
  experience: [
    { role: 'Frontend Developer Intern', where: 'The Snippet, Aalamarm Incubator, Coimbatore', when: 'Jun to Jul 2026', text: 'A month of frontend development on real product work.' },
    { role: 'Gaming Intern', where: 'All Real', when: '2026', text: 'Hands-on Unity and Blender. Developed the mobile game Malayaan.', work: 'malayaan' },
    { role: 'MERN Stack Intern', where: 'BYTS', when: '2025', text: 'Built a full-stack grocery shop with accounts, products, cart and orders.', work: 'angaadi' }
  ],
  skills: [
    ['languages', ['Python', 'JavaScript', 'Java', 'C', 'C++', 'SQL']],
    ['frontend', ['React', 'Tailwind CSS', 'HTML', 'CSS']],
    ['backend', ['Node.js', 'Express', 'FastAPI', 'Django']],
    ['ai', ['PyTorch', 'TensorFlow', 'scikit-learn', 'XGBoost', 'LangChain', 'RAG', 'OpenCV']],
    ['data', ['MongoDB', 'MySQL', 'Firebase']],
    ['games', ['Unity', 'C#', 'Blender']],
    ['tools', ['Git', 'GitHub', 'VS Code', 'Postman', 'Canva', 'Excel', 'PowerPoint']],
    ['core', ['DSA', 'OOP', 'DBMS', 'Operating systems', 'Networks']]
  ] as [string, string[]][],
  awards: [
    ['Winner', 'Coding Carnival'],
    ['Winner', 'Intra-College Debate Competition'],
    ['Second prize', 'Design Thinking Mini Project Expo'],
    ['Top 20 team', 'Smart India Hackathon, college level'],
    ['Finalist', 'Selfie Hackathon'],
    ['Took part', 'Global Game Jam'],
    ['Took part', 'Indie Connect Game Jam']
  ],
  certificates: [
    { name: 'AWS Certified Cloud Practitioner', by: 'AWS', year: 2026, top: true },
    { name: 'Design Thinking, A Primer', by: 'NPTEL', year: 2026 },
    { name: 'Programming, Data Structures and Algorithms using Python', by: 'NPTEL', year: 2025 },
    { name: 'Problem Solving Through Programming in C', by: 'NPTEL', year: 2025 },
    { name: 'ChatGPT for Everyone', by: 'GUVI and HCL', year: 2025, link: 'https://www.guvi.in/certificate?id=vlhrwJ582B10722e76' },
    { name: 'Java (Basic)', by: 'HackerRank', year: 2025 },
    { name: 'Python (Basic)', by: 'HackerRank', year: 2025 },
    { name: 'SQL (Basic)', by: 'HackerRank', year: 2025 }
  ] as { name: string; by: string; year: number; top?: boolean; link?: string }[],
  coding: [
    { site: 'LeetCode', big: '1650+', small: 'contest rating, 120+ solved, 50 day badge', url: 'https://leetcode.com/u/Dhanwanth-1306/' },
    { site: 'CodeChef', big: '55+', small: 'problems solved', url: 'https://www.codechef.com/users/raw_monkeys_16' },
    { site: 'HackerRank', big: '2★', small: 'in C and C++, 1★ in Python', url: 'https://www.hackerrank.com/profile/dhanwanth_dj_13' }
  ],
  github: 'dhanwanth-dh'
};
