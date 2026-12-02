CREATE TABLE IF NOT EXISTS users (
 id SERIAL PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
 role TEXT NOT NULL CHECK (role IN ('learner','instructor','author','assessor','admin'))
);
CREATE TABLE IF NOT EXISTS courses (
 id SERIAL PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
 instructor_id INT REFERENCES users(id), published BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS lessons (
 id SERIAL PRIMARY KEY, course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
 title TEXT NOT NULL, content TEXT NOT NULL, position INT NOT NULL,
 video_url TEXT, UNIQUE(course_id, position)
);
CREATE TABLE IF NOT EXISTS enrollments (
 id SERIAL PRIMARY KEY, user_id INT REFERENCES users(id), course_id INT REFERENCES courses(id),
 created_at TIMESTAMPTZ DEFAULT now(), UNIQUE(user_id, course_id)
);
CREATE TABLE IF NOT EXISTS progress (
 id SERIAL PRIMARY KEY, user_id INT REFERENCES users(id), lesson_id INT REFERENCES lessons(id),
 completed BOOLEAN NOT NULL DEFAULT FALSE, updated_at TIMESTAMPTZ DEFAULT now(),
 UNIQUE(user_id, lesson_id)
);
CREATE TABLE IF NOT EXISTS quizzes (
 id SERIAL PRIMARY KEY, course_id INT REFERENCES courses(id), title TEXT NOT NULL,
 pass_mark INT NOT NULL DEFAULT 60, max_attempts INT NOT NULL DEFAULT 3
);
CREATE TABLE IF NOT EXISTS questions (
 id SERIAL PRIMARY KEY, quiz_id INT REFERENCES quizzes(id) ON DELETE CASCADE,
 prompt TEXT NOT NULL, options JSONB NOT NULL, correct_index INT NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (
 id SERIAL PRIMARY KEY, user_id INT REFERENCES users(id), quiz_id INT REFERENCES quizzes(id),
 score INT NOT NULL, passed BOOLEAN NOT NULL, answers JSONB NOT NULL,
 created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS assignments (
 id SERIAL PRIMARY KEY, course_id INT REFERENCES courses(id), title TEXT NOT NULL,
 instructions TEXT NOT NULL, due_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS submissions (
 id SERIAL PRIMARY KEY, assignment_id INT REFERENCES assignments(id), user_id INT REFERENCES users(id),
 body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'submitted',
 grade INT CHECK (grade BETWEEN 0 AND 100), feedback TEXT DEFAULT '',
 submitted_at TIMESTAMPTZ DEFAULT now(), UNIQUE(assignment_id,user_id)
);
CREATE TABLE IF NOT EXISTS certificates (
 id SERIAL PRIMARY KEY, user_id INT REFERENCES users(id), course_id INT REFERENCES courses(id),
 code TEXT UNIQUE NOT NULL, issued_at TIMESTAMPTZ DEFAULT now(), UNIQUE(user_id,course_id)
);
CREATE TABLE IF NOT EXISTS notifications (
 id SERIAL PRIMARY KEY, user_id INT REFERENCES users(id), message TEXT NOT NULL,
 read BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ DEFAULT now()
);
INSERT INTO users(name,email,role) VALUES
 ('Maya Learner','learner@example.com','learner'),
 ('Alex Instructor','instructor@example.com','instructor'),
 ('Admin User','admin@example.com','admin'),
 ('Course Author','author@example.com','author'),
 ('Assessment Reviewer','assessor@example.com','assessor')
ON CONFLICT(email) DO NOTHING;
INSERT INTO courses(title,description,instructor_id,published)
SELECT 'Full-Stack Foundations','Build practical web applications with APIs, databases and modern UI.',id,true
FROM users WHERE email='instructor@example.com'
ON CONFLICT DO NOTHING;
INSERT INTO lessons(course_id,title,content,position,video_url)
SELECT c.id, v.title, v.content, v.pos, 'https://example.com/sandbox-video'
FROM courses c CROSS JOIN (VALUES
 ('Welcome to the course','Course goals, learning path and expectations.',1),
 ('Building REST APIs','Resources, HTTP methods, validation and error handling.',2),
 ('Working with PostgreSQL','Tables, constraints, indexes and transactions.',3)
) AS v(title,content,pos)
WHERE c.title='Full-Stack Foundations'
AND NOT EXISTS (SELECT 1 FROM lessons l WHERE l.course_id=c.id);
INSERT INTO quizzes(course_id,title,pass_mark,max_attempts)
SELECT id,'Web Engineering Checkpoint',60,3 FROM courses WHERE title='Full-Stack Foundations'
AND NOT EXISTS (SELECT 1 FROM quizzes q WHERE q.course_id=courses.id);
INSERT INTO questions(quiz_id,prompt,options,correct_index)
SELECT q.id,'Which HTTP method is normally used to retrieve a resource?',
'["POST","GET","PATCH","DELETE"]'::jsonb,1 FROM quizzes q
WHERE q.title='Web Engineering Checkpoint' AND NOT EXISTS(SELECT 1 FROM questions x WHERE x.quiz_id=q.id);
INSERT INTO questions(quiz_id,prompt,options,correct_index)
SELECT q.id,'Which database feature helps enforce referential integrity?',
'["CSS","Foreign key","Cache","Cookie"]'::jsonb,1 FROM quizzes q
WHERE q.title='Web Engineering Checkpoint' AND
(SELECT count(*) FROM questions x WHERE x.quiz_id=q.id)<2;
INSERT INTO assignments(course_id,title,instructions,due_at)
SELECT id,'API Design Exercise','Describe three endpoints for a course platform, including validation and error responses.',now()+interval '14 days'
FROM courses WHERE title='Full-Stack Foundations'
AND NOT EXISTS(SELECT 1 FROM assignments a WHERE a.course_id=courses.id);
