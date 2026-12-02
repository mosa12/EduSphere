from fastapi.testclient import TestClient
from app.main import app
client=TestClient(app)

def test_grade_passes():
    r=client.post('/grade',json={'answers':[{'question_id':'q1','selected':1,'correct':1},{'question_id':'q2','selected':0,'correct':0}]})
    assert r.status_code==200 and r.json()['score']==100 and r.json()['passed']

def test_grade_rejects_empty():
    r=client.post('/grade',json={'answers':[]})
    assert r.status_code==422

def test_at_risk_rule():
    r=client.post('/analytics/cohort',json=[{'learner':'A','completion':20,'average_score':70,'days_inactive':2}])
    assert r.json()['at_risk']==['A']
