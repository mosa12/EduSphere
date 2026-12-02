import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import { pool } from './db.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use((req,res,next)=>{ req.requestId=crypto.randomUUID(); res.setHeader('x-request-id',req.requestId); next(); });
const asyncRoute = fn => (req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const roles = ['learner','instructor','author','assessor','admin'];
function actor(req) {
  const email = req.header('x-demo-user') || 'learner@example.com';
  return pool.query('SELECT id,name,email,role FROM users WHERE email=$1',[email])
    .then(r=>r.rows[0] || null);
}
const requireRole = (...allowed) => asyncRoute(async(req,res,next)=>{
  req.user=await actor(req);
  if(!req.user) return res.status(401).json({error:'Unknown demo user'});
  if(!allowed.includes(req.user.role)) return res.status(403).json({error:'Role not permitted'});
  next();
});
app.get('/health', asyncRoute(async(req,res)=>{ await pool.query('SELECT 1'); res.json({status:'ok',service:'edusphere-api'}); }));
app.get('/api/v1/me',requireRole(...roles),(req,res)=>res.json(req.user));
app.get('/api/v1/courses',requireRole(...roles),asyncRoute(async(req,res)=>{
 const r=await pool.query(`SELECT c.*,u.name instructor,
 (SELECT count(*) FROM lessons l WHERE l.course_id=c.id) lesson_count
 FROM courses c LEFT JOIN users u ON u.id=c.instructor_id WHERE c.published=true ORDER BY c.id`);
 res.json(r.rows);
}));
app.post('/api/v1/courses',requireRole('instructor','author','admin'),asyncRoute(async(req,res)=>{
 const body=z.object({title:z.string().min(3),description:z.string().default('')}).parse(req.body);
 const r=await pool.query('INSERT INTO courses(title,description,instructor_id) VALUES($1,$2,$3) RETURNING *',[body.title,body.description,req.user.id]);
 res.status(201).json(r.rows[0]);
}));
app.get('/api/v1/courses/:id/lessons',requireRole(...roles),asyncRoute(async(req,res)=>{
 const r=await pool.query('SELECT * FROM lessons WHERE course_id=$1 ORDER BY position',[req.params.id]); res.json(r.rows);
}));
app.post('/api/v1/courses/:id/enroll',requireRole('learner','admin'),asyncRoute(async(req,res)=>{
 const r=await pool.query('INSERT INTO enrollments(user_id,course_id) VALUES($1,$2) ON CONFLICT(user_id,course_id) DO NOTHING RETURNING *',[req.user.id,req.params.id]);
 res.status(201).json({enrolled:true,created:r.rowCount===1});
}));
app.post('/api/v1/lessons/:id/complete',requireRole('learner','admin'),asyncRoute(async(req,res)=>{
 const lesson=await pool.query('SELECT course_id,position FROM lessons WHERE id=$1',[req.params.id]);
 if(!lesson.rowCount) return res.status(404).json({error:'Lesson not found'});
 const enrolled=await pool.query('SELECT 1 FROM enrollments WHERE user_id=$1 AND course_id=$2',[req.user.id,lesson.rows[0].course_id]);
 if(!enrolled.rowCount) return res.status(403).json({error:'Enrollment required'});
 if(lesson.rows[0].position>1){
  const prev=await pool.query('SELECT id FROM lessons WHERE course_id=$1 AND position=$2',[lesson.rows[0].course_id,lesson.rows[0].position-1]);
  if(prev.rowCount){const done=await pool.query('SELECT completed FROM progress WHERE user_id=$1 AND lesson_id=$2',[req.user.id,prev.rows[0].id]); if(!done.rows[0]?.completed) return res.status(409).json({error:'Complete the previous lesson first'});}
 }
 await pool.query('INSERT INTO progress(user_id,lesson_id,completed) VALUES($1,$2,true) ON CONFLICT(user_id,lesson_id) DO UPDATE SET completed=true,updated_at=now()',[req.user.id,req.params.id]);
 res.json({completed:true});
}));
app.get('/api/v1/progress',requireRole(...roles),asyncRoute(async(req,res)=>{
 const r=await pool.query(`SELECT c.id course_id,c.title,
 count(l.id)::int total_lessons,
 count(p.id) FILTER(WHERE p.completed)::int completed_lessons
 FROM enrollments e JOIN courses c ON c.id=e.course_id
 LEFT JOIN lessons l ON l.course_id=c.id
 LEFT JOIN progress p ON p.lesson_id=l.id AND p.user_id=e.user_id
 WHERE e.user_id=$1 GROUP BY c.id,c.title`,[req.user.id]); res.json(r.rows);
}));
app.get('/api/v1/quizzes',requireRole(...roles),asyncRoute(async(req,res)=>{
 const r=await pool.query('SELECT id,course_id,title,pass_mark,max_attempts FROM quizzes ORDER BY id'); res.json(r.rows);
}));
app.get('/api/v1/quizzes/:id',requireRole('learner','admin'),asyncRoute(async(req,res)=>{
 const q=await pool.query('SELECT id,course_id,title,pass_mark,max_attempts FROM quizzes WHERE id=$1',[req.params.id]);
 if(!q.rowCount) return res.status(404).json({error:'Quiz not found'});
 const enrolled=await pool.query('SELECT 1 FROM enrollments WHERE user_id=$1 AND course_id=$2',[req.user.id,q.rows[0].course_id]);
 if(!enrolled.rowCount) return res.status(403).json({error:'Enrollment required'});
 const questions=await pool.query('SELECT id,prompt,options FROM questions WHERE quiz_id=$1',[req.params.id]);
 res.json({...q.rows[0],questions:questions.rows});
}));
app.post('/api/v1/quizzes/:id/attempts',requireRole('learner','admin'),asyncRoute(async(req,res)=>{
 const schema=z.object({answers:z.record(z.coerce.number().int().min(0))});
 const {answers}=schema.parse(req.body);
 const client=await pool.connect();
 try{
  await client.query('BEGIN');
  const q=await client.query('SELECT * FROM quizzes WHERE id=$1 FOR UPDATE',[req.params.id]);
  if(!q.rowCount) throw Object.assign(new Error('Quiz not found'),{status:404});
  const enrolled=await client.query('SELECT 1 FROM enrollments WHERE user_id=$1 AND course_id=$2',[req.user.id,q.rows[0].course_id]);
  if(!enrolled.rowCount) throw Object.assign(new Error('Enrollment required'),{status:403});
  const count=await client.query('SELECT count(*)::int n FROM attempts WHERE user_id=$1 AND quiz_id=$2',[req.user.id,req.params.id]);
  if(count.rows[0].n>=q.rows[0].max_attempts) throw Object.assign(new Error('Attempt limit reached'),{status:409});
  const questions=await client.query('SELECT id,correct_index FROM questions WHERE quiz_id=$1',[req.params.id]);
  if(!questions.rowCount) throw Object.assign(new Error('Quiz has no questions'),{status:422});
  let correct=0; for(const item of questions.rows) if(Number(answers[item.id])===item.correct_index) correct++;
  const score=Math.round(correct/questions.rowCount*100), passed=score>=q.rows[0].pass_mark;
  const saved=await client.query('INSERT INTO attempts(user_id,quiz_id,score,passed,answers) VALUES($1,$2,$3,$4,$5) RETURNING id,score,passed',[req.user.id,req.params.id,score,passed,JSON.stringify(answers)]);
  await client.query('COMMIT'); res.status(201).json(saved.rows[0]);
 }catch(e){await client.query('ROLLBACK'); throw e;}finally{client.release();}
}));
app.get('/api/v1/assignments',requireRole(...roles),asyncRoute(async(req,res)=>{
 const r=await pool.query('SELECT a.*,c.title course_title FROM assignments a JOIN courses c ON c.id=a.course_id ORDER BY a.id'); res.json(r.rows);
}));
app.post('/api/v1/assignments/:id/submit',requireRole('learner','admin'),asyncRoute(async(req,res)=>{
 const body=z.object({body:z.string().min(10).max(10000)}).parse(req.body);
 const a=await pool.query('SELECT course_id FROM assignments WHERE id=$1',[req.params.id]);
 if(!a.rowCount) return res.status(404).json({error:'Assignment not found'});
 const en=await pool.query('SELECT 1 FROM enrollments WHERE user_id=$1 AND course_id=$2',[req.user.id,a.rows[0].course_id]);
 if(!en.rowCount) return res.status(403).json({error:'Enrollment required'});
 const r=await pool.query(`INSERT INTO submissions(assignment_id,user_id,body) VALUES($1,$2,$3)
 ON CONFLICT(assignment_id,user_id) DO UPDATE SET body=EXCLUDED.body,status='resubmitted',submitted_at=now()
 RETURNING *`,[req.params.id,req.user.id,body.body]); res.status(201).json(r.rows[0]);
}));
app.get('/api/v1/submissions',requireRole('instructor','assessor','admin'),asyncRoute(async(req,res)=>{
 const r=await pool.query(`SELECT s.*,u.name learner,a.title assignment FROM submissions s
 JOIN users u ON u.id=s.user_id JOIN assignments a ON a.id=s.assignment_id ORDER BY s.submitted_at DESC`); res.json(r.rows);
}));
app.patch('/api/v1/submissions/:id/grade',requireRole('instructor','assessor','admin'),asyncRoute(async(req,res)=>{
 const body=z.object({grade:z.number().int().min(0).max(100),feedback:z.string().max(2000).default('')}).parse(req.body);
 const r=await pool.query("UPDATE submissions SET grade=$1,feedback=$2,status='graded' WHERE id=$3 RETURNING *",[body.grade,body.feedback,req.params.id]);
 if(!r.rowCount) return res.status(404).json({error:'Submission not found'}); res.json(r.rows[0]);
}));
app.get('/api/v1/certificates',requireRole('learner','admin'),asyncRoute(async(req,res)=>{
 const eligible=await pool.query(`SELECT c.id course_id,c.title FROM courses c JOIN enrollments e ON e.course_id=c.id AND e.user_id=$1
 WHERE (SELECT count(*) FROM lessons l WHERE l.course_id=c.id) =
 (SELECT count(*) FROM progress p JOIN lessons l ON l.id=p.lesson_id WHERE l.course_id=c.id AND p.user_id=$1 AND p.completed)
 AND EXISTS(SELECT 1 FROM quizzes q JOIN attempts a ON a.quiz_id=q.id WHERE q.course_id=c.id AND a.user_id=$1 AND a.passed)`,[req.user.id]);
 for(const c of eligible.rows) await pool.query('INSERT INTO certificates(user_id,course_id,code) VALUES($1,$2,$3) ON CONFLICT(user_id,course_id) DO NOTHING',[req.user.id,c.course_id,'EDU-'+req.user.id+'-'+c.course_id]);
 const r=await pool.query('SELECT * FROM certificates WHERE user_id=$1',[req.user.id]); res.json(r.rows);
}));
app.get('/api/v1/admin/overview',requireRole('admin'),asyncRoute(async(req,res)=>{
 const [users,courses,enrollments,subs]=await Promise.all([
 pool.query('SELECT count(*)::int n FROM users'),pool.query('SELECT count(*)::int n FROM courses'),
 pool.query('SELECT count(*)::int n FROM enrollments'),pool.query('SELECT count(*)::int n FROM submissions')]);
 res.json({users:users.rows[0].n,courses:courses.rows[0].n,enrollments:enrollments.rows[0].n,submissions:subs.rows[0].n});
}));
app.get('/api/v1/notifications',requireRole(...roles),asyncRoute(async(req,res)=>{
 const r=await pool.query('SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC',[req.user.id]); res.json(r.rows);
}));
app.use((err,req,res,next)=>{
 const status=err.status || (err.name==='ZodError'?400:500);
 res.status(status).json({error:status===500?'Internal server error':err.message,requestId:req.requestId});
});
const port=process.env.PORT||4000;
app.listen(port,()=>console.log(`EduSphere API listening on ${port}`));
