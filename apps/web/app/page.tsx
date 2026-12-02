'use client';
import {useEffect,useState} from 'react';
const API=process.env.NEXT_PUBLIC_API_URL||'http://localhost:4000';
type Course={id:number,title:string,description:string,instructor:string,lesson_count:number};
type Lesson={id:number,title:string,content:string,position:number};
type Quiz={id:number,title:string,course_id:number,pass_mark:number};
type Assignment={id:number,title:string,instructions:string,course_title:string};
export default function Home(){
 const [role,setRole]=useState('learner'),[tab,setTab]=useState('Overview'),[courses,setCourses]=useState<Course[]>([]),
 [lessons,setLessons]=useState<Lesson[]>([]),[quizzes,setQuizzes]=useState<Quiz[]>([]),[assignments,setAssignments]=useState<Assignment[]>([]),
 [progress,setProgress]=useState<any[]>([]),[submissions,setSubmissions]=useState<any[]>([]),[certs,setCerts]=useState<any[]>([]),
 [overview,setOverview]=useState<any>(null),[message,setMessage]=useState(''),[selectedCourse,setSelectedCourse]=useState(1),
 [quiz,setQuiz]=useState<any>(null),[answers,setAnswers]=useState<Record<string,number>>({}),[assignmentText,setAssignmentText]=useState('');
 const email=role==='learner'?'learner@example.com':role==='admin'?'admin@example.com':role==='author'?'author@example.com':role==='assessor'?'assessor@example.com':'instructor@example.com';
 async function api(path:string,method='GET',body?:any){
  const r=await fetch(API+path,{method,headers:{'Content-Type':'application/json','x-demo-user':email},...(body?{body:JSON.stringify(body)}:{})});
  const data=await r.json(); if(!r.ok)throw new Error(data.error||data.detail||'Request failed'); return data;
 }
 async function load(){
  try{
   const [c,q,a]=await Promise.all([api('/api/v1/courses'),api('/api/v1/quizzes'),api('/api/v1/assignments')]);
   setCourses(c);setQuizzes(q);setAssignments(a);
   if(role==='learner'){setProgress(await api('/api/v1/progress'));setCerts(await api('/api/v1/certificates'));}
   if(['instructor','assessor','admin'].includes(role))setSubmissions(await api('/api/v1/submissions'));
   if(role==='admin')setOverview(await api('/api/v1/admin/overview'));
  }catch(e:any){setMessage(e.message);}
 }
 useEffect(()=>{load();},[role]);
 async function act(fn:()=>Promise<any>,success:string){try{const d=await fn();setMessage(success);await load();return d;}catch(e:any){setMessage(e.message);}}
 async function openCourse(id:number){setSelectedCourse(id);try{setLessons(await api(`/api/v1/courses/${id}/lessons`));setTab('Lessons');}catch(e:any){setMessage(e.message);}}
 async function startQuiz(id:number){try{setQuiz(await api(`/api/v1/quizzes/${id}`));setAnswers({});setTab('Quiz');}catch(e:any){setMessage(e.message);}}
 async function submitQuiz(){if(!quiz)return;await act(async()=>api(`/api/v1/quizzes/${quiz.id}/attempts`,'POST',{answers}), 'Quiz submitted. Check your result below.');setQuiz(null);}
 const nav=['Overview','Courses','Lessons','Assessments','Assignments','Progress','Certificates','Instructor','Reports'];
 return <main className="shell">
  <header><div><div className="brand">EduSphere</div><div className="muted">Learning, assessment & course operations</div></div>
   <div><label>Demo role</label><select value={role} onChange={e=>{setRole(e.target.value);setTab('Overview');setMessage('')}}>
    <option value="learner">Learner</option><option value="instructor">Instructor</option><option value="author">Course author</option><option value="assessor">Assessor</option><option value="admin">Administrator</option>
   </select></div></header>
  <h1>{role==='learner'?'My learning space':role==='admin'?'Administration':role==='instructor'?'Instructor workspace':role==='author'?'Course authoring':'Assessment review'}</h1>
  <p className="muted">Signed in as {email} · Local demonstration account</p>
  <nav className="tabs">{nav.filter(n=>role==='learner'?['Overview','Courses','Lessons','Assessments','Assignments','Progress','Certificates'].includes(n):role==='admin'?['Overview','Courses','Instructor','Reports'].includes(n):['Overview','Courses','Instructor','Reports'].includes(n)).map(n=><button key={n} className={tab===n?'active':''} onClick={()=>setTab(n)}>{n}</button>)}</nav>
  {message&&<div className={'notice '+(message.toLowerCase().includes('error')?'error':'')}>{message}<button style={{float:'right'}} onClick={()=>setMessage('')}>×</button></div>}
  {tab==='Overview'&&<div className="grid">
   <section className="card"><h2>Available courses</h2><h1>{courses.length}</h1><p className="muted">Published learning paths</p></section>
   <section className="card"><h2>My enrollments</h2><h1>{progress.length}</h1><p className="muted">Courses in progress</p></section>
   <section className="card"><h2>Certificates</h2><h1>{certs.length}</h1><p className="muted">Eligible course completions</p></section>
   <section className="card"><h2>Assessments</h2><h1>{quizzes.length+assignments.length}</h1><p className="muted">Quizzes and assignments</p></section>
   {overview&&<section className="card"><h2>Platform snapshot</h2><p>{overview.users} users · {overview.courses} courses · {overview.enrollments} enrollments · {overview.submissions} submissions</p></section>}
   <section className="card"><h2>Quick start</h2><p>Browse a course, enroll, complete lessons and pass the checkpoint quiz to qualify for a certificate.</p><button onClick={()=>setTab('Courses')}>Browse courses</button></section>
  </div>}
  {tab==='Courses'&&<div className="grid">{courses.map(c=><section className="card" key={c.id}><span className="pill">{c.lesson_count} lessons</span><h2>{c.title}</h2><p>{c.description}</p><p className="muted">Instructor: {c.instructor||'Course team'}</p><div className="row"><button onClick={()=>act(()=>api(`/api/v1/courses/${c.id}/enroll`,'POST',{}),'Enrollment saved')}>Enroll</button><button onClick={()=>openCourse(c.id)}>View lessons</button></div></section>)}</div>}
  {tab==='Lessons'&&<section className="card"><h2>Course lessons</h2>{lessons.map(l=><div className="item" key={l.id}><b>{l.position}. {l.title}</b><p>{l.content}</p><div className="row"><span className="pill">Video provider: sandbox</span><button onClick={()=>act(()=>api(`/api/v1/lessons/${l.id}/complete`,'POST',{}),'Lesson marked complete')}>Mark complete</button></div></div>)}</section>}
  {tab==='Assessments'&&<div className="grid">{quizzes.map(q=><section className="card" key={q.id}><span className="pill">Pass mark {q.pass_mark}%</span><h2>{q.title}</h2><p>Timed assessment workflow with server-side grading and attempt policy.</p><button onClick={()=>startQuiz(q.id)}>Start quiz</button></section>)}</div>}
  {tab==='Quiz'&&quiz&&<section className="card"><h2>{quiz.title}</h2><p className="muted">Pass mark {quiz.pass_mark}% · Attempt limit {quiz.max_attempts}</p>{quiz.questions.map((q:any)=><div className="item" key={q.id}><b>{q.prompt}</b>{q.options.map((o:string,i:number)=><label className="row" key={i}><input style={{width:18,margin:8}} type="radio" name={'q'+q.id} checked={answers[q.id]===i} onChange={()=>setAnswers({...answers,[q.id]:i})}/>{o}</label>)}</div>)}<button onClick={submitQuiz}>Submit answers</button></section>}
  {tab==='Assignments'&&<div className="grid">{assignments.map(a=><section className="card" key={a.id}><h2>{a.title}</h2><p>{a.instructions}</p><p className="muted">{a.course_title}</p><textarea value={assignmentText} onChange={e=>setAssignmentText(e.target.value)} placeholder="Write your submission (minimum 10 characters)"/><button onClick={()=>act(()=>api(`/api/v1/assignments/${a.id}/submit`,'POST',{body:assignmentText}),'Assignment submitted')}>Submit assignment</button></section>)}</div>}
  {tab==='Progress'&&<section className="card"><h2>Learning progress</h2>{progress.map(p=><div className="item" key={p.course_id}><b>{p.title}</b><p>{p.completed_lessons} / {p.total_lessons} lessons complete</p><div style={{height:9,background:'#e7eaf1',borderRadius:8}}><div style={{height:9,width:(p.total_lessons?p.completed_lessons/p.total_lessons*100:0)+'%',background:'#3157d5',borderRadius:8}}/></div></div>)}</section>}
  {tab==='Certificates'&&<section className="card"><h2>Certificates</h2>{certs.length?certs.map(c=><div className="item" key={c.id}><b>{c.code}</b><p>Course completion certificate · {new Date(c.issued_at).toLocaleDateString()}</p></div>):<p>Complete all lessons and pass a quiz to unlock certificate eligibility.</p>}</section>}
  {tab==='Instructor'&&<div className="grid"><section className="card"><h2>Create course</h2><CourseForm onCreate={async(title,description)=>act(()=>api('/api/v1/courses','POST',{title,description}),'Course created')}/></section><section className="card"><h2>Submissions to grade</h2>{submissions.length?submissions.map(s=><GradeItem key={s.id} item={s} onGrade={(grade,feedback)=>act(()=>api(`/api/v1/submissions/${s.id}/grade`,'PATCH',{grade,feedback}),'Grade saved')}/>):<p>No submissions yet. Submit work as a learner to populate this queue.</p>}</section></div>}
  {tab==='Reports'&&<section className="card"><h2>Learning operations report</h2>{overview?<pre>{JSON.stringify(overview,null,2)}</pre>:<p>Switch to administrator role to view platform totals.</p>}<p className="muted">Detailed cohort analytics endpoint: POST analytics service /analytics/cohort.</p></section>}
  <footer className="muted" style={{marginTop:30,fontSize:12}}>EduSphere demo · Synthetic data only · Sandbox integrations clearly marked</footer>
 </main>
}
function CourseForm({onCreate}:{onCreate:(t:string,d:string)=>void}){const [title,setTitle]=useState(''),[description,setDescription]=useState('');return <form onSubmit={e=>{e.preventDefault();onCreate(title,description);setTitle('');setDescription('')}}><label>Course title</label><input value={title} onChange={e=>setTitle(e.target.value)} minLength={3} required/><label>Description</label><textarea value={description} onChange={e=>setDescription(e.target.value)}/><button>Create course</button></form>}
function GradeItem({item,onGrade}:{item:any,onGrade:(g:number,f:string)=>void}){const [grade,setGrade]=useState(80),[feedback,setFeedback]=useState('Good work. Review the API error cases.');return <div className="item"><b>{item.learner} · {item.assignment}</b><p>{item.body}</p><label>Grade / 100</label><input type="number" min="0" max="100" value={grade} onChange={e=>setGrade(Number(e.target.value))}/><textarea value={feedback} onChange={e=>setFeedback(e.target.value)}/><button onClick={()=>onGrade(grade,feedback)}>Save grade</button></div>}
