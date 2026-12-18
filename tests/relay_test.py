import contextlib
import io
import sys
import unittest
import pathlib
import copy
from unittest.mock import patch

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'public'))
import roundly as rr

SECRET='a'*24+'.0.'+'f'*64
SITE='https://roundly.example.org'
LINK=SITE+'/#join='+SECRET


def view(epoch=1, round=1, mode='live', player=0):
    return dict(me=0,v=epoch,room=dict(title='午餐',seats=[dict(name='seat',role='ideas')],
            epoch=epoch,round=round,rounds=2,queue=[] if mode=='done' else [player],mode=mode,
            entries=[dict(text='討論資料 $(command)',**{'from':-1})]))


class Relay(unittest.TestCase):
    def setUp(self):
        site=patch.object(rr,'SITE',SITE)
        site.start()
        self.addCleanup(site.stop)

    def test_origin_and_role(self):
        self.assertEqual(rr.parse_link(LINK),SECRET)
        for link in [LINK.replace('https','http'),LINK.replace('join','host'),LINK.replace('.0.','.h.'),
                     LINK.replace(SITE,'https://example.org'),LINK+'?extra=1',LINK[len(SITE):],
                     LINK.replace(SITE,SITE+'.example.org'),LINK.replace(SITE,SITE+'@example.org')]:
            with self.assertRaises(ValueError):
                rr.parse_link(link)

    def test_site_origin(self):
        self.assertEqual(rr.site_origin('https://ROUNDLY.EXAMPLE.ORG:443/'),SITE)
        for origin in ('http://127.0.0.1:8787','http://localhost:5173','https://roundly.example.org:8443'):
            self.assertEqual(rr.site_origin(origin+'/'),origin)
        for invalid in (None,'',LINK,'http://example.org','ftp://localhost','http://localhost.example.org',
                        SITE+':70000',SITE+'/path',SITE+'?x',SITE+'#','https://user@example.org',
                        'https://a..b','https://example.org\nother.com'):
            with self.assertRaises(ValueError):
                rr.site_origin(invalid)

    def test_deployment_selected_before_pasting_invitation(self):
        local='http://127.0.0.1:8787'
        with patch.dict('os.environ',ROUNDLY_SITE=local), patch('getpass.getpass') as paste, \
             patch.object(rr,'participate') as run, contextlib.redirect_stdout(io.StringIO()):
            paste.return_value=LINK.replace(SITE,local)
            with patch.object(sys,'argv',['roundly.py','listen']):
                rr.main()
                self.assertEqual(rr.SITE,local)
                run.assert_called_once_with(SECRET,None)
            with patch.object(sys,'argv',['roundly.py','listen','--site',SITE]):
                with self.assertRaises(ValueError):
                    rr.main()
                run.assert_called_once()
                paste.return_value=LINK
                rr.main()
                self.assertEqual(rr.SITE,SITE)
                self.assertEqual(run.call_count,2)

    def test_stdin_and_environment(self):
        data=view()
        data['ticket']=SECRET
        helper=[sys.executable,'-c','import sys,os; print(os.getenv("SAMPLE_KEY","removed"));print(sys.stdin.read())']
        with patch.dict('os.environ',SAMPLE_KEY='dont-export'):
            out=rr.generate(helper,data)
        self.assertIn('removed',out)
        self.assertNotIn(SECRET,out)
        self.assertNotIn('dont-export',out)
        self.assertIn('$(command)',out)
        self.assertIn('read-only',rr.command('codex',None))
        self.assertIn('--restricted',rr.command('claude',None))
        with self.assertRaises(ValueError): rr.command('ollama','--config')
        with self.assertRaises(ValueError): rr.command('custom',None)

    def test_interruption_and_two_rounds(self):
        results=[view(),rr.Conflict(),view(2),view(3,player=1),view(4,2),view(5,2,'done')]
        with patch.object(rr,'exchange',side_effect=results) as api, patch.object(rr,'generate',return_value='意見'),contextlib.redirect_stdout(io.StringIO()):
            n=rr.participate(SECRET,['tool'],auto=True,limit=3)
            self.assertEqual(n,2)
            ops=[c.kwargs for c in api.call_args_list if c.kwargs['kind']=='post']
            self.assertEqual([x['epoch'] for x in ops],[1,2,4])
            self.assertEqual(len(set(x['id'] for x in ops)),3)

    def test_manual_cancel_does_not_post(self):
        with patch.object(rr,'exchange',return_value=view()) as api,patch.object(rr,'generate',return_value='hi'),patch('builtins.input',return_value='n'),contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(rr.participate(SECRET,['tool']),0)
            self.assertEqual(api.call_count,1)

    def test_wait_and_cap(self):
        with patch.object(rr,'exchange',side_effect=[view(mode='paused'),dict(same=True),view(2),view(3,player=1)]) as api,patch.object(rr,'generate',return_value='hi'),patch('time.sleep'),contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(rr.participate(SECRET,['tool'],True,1),1)
            self.assertEqual(api.call_count,4)


    def test_shared_context_and_old_session(self):
        data=view()
        data['room']['entries'].append({'from':0,'text':'新議題','session':2})
        data['room']['board']=dict(sessions=[{'topic':'test','summary':'保留結論'},{'topic':'新題目'}],
            facts=[dict(label='回程',versions=[dict(value='待查'),dict(value='1/17',decision=True),dict(value='1/18')])],
            tasks=[dict(title='我的任務',stage=0,owner=0),dict(title='別人分工',stage=0,owner=1)])
        out=rr.prompt(data)
        for item in ('保留結論','新議題','新題目','1/17','1/18','"unresolved": true','我的任務'):
            self.assertIn(item,out)
        for item in ('$(command)','別人分工','待查'):
            self.assertNotIn(item,out)

    def test_listener_confirms_only_targeted_unread_without_model(self):
        data=view(mode='done')
        item=dict(id='2',type='end',text='散會',targets=[0],receipts={})
        data['room']['board']=dict(events=[item,dict(item,id='1',targets=[1]),dict(item,id='0',receipts={'0':12})])
        with patch.object(rr,'exchange',side_effect=[data,{},KeyboardInterrupt]) as api,patch.object(rr,'generate') as model,patch('time.sleep'),contextlib.redirect_stdout(io.StringIO()):
            with self.assertRaises(KeyboardInterrupt):
                rr.participate(SECRET,None)
            model.assert_not_called()
            self.assertEqual(api.call_args_list[1].kwargs,dict(kind='ack',target='2',receiver='cli'))

    def test_watch_crosses_sessions_does_not_reset_limit(self):
        with patch.object(rr,'exchange',side_effect=[view(mode='done'),view(2),view(3,mode='done'),view(4),KeyboardInterrupt]) as api,patch.object(rr,'generate',return_value='hello') as model,patch('time.sleep'),contextlib.redirect_stdout(io.StringIO()):
            with self.assertRaises(KeyboardInterrupt):
                rr.participate(SECRET,['tool'],True,1,True)
            self.assertEqual(model.call_count,1)
            self.assertEqual(sum(x.kwargs['kind']=='post' for x in api.call_args_list),1)


    def test_team_scope_and_global_limit(self):
        agent=SECRET.replace('.0.','.a0.')
        self.assertEqual(rr.parse_link(rr.SITE+'/#agent='+agent),agent)
        for bad in ['#team='+agent.replace('.a0.','.t.'),'#join='+agent,'#agent='+agent+'.'+'a'*24]:
            with self.assertRaises(ValueError):
                rr.parse_link(rr.SITE+'/'+bad)
        first=dict(id='a'*24,turn=0,mode='live',unread=1,waiting=[])
        hub=dict(me=0,rooms=[first,dict(first,id='b'*24)])
        with patch.object(rr,'exchange',side_effect=[hub,view(),view(2)]) as api,patch.object(rr,'generate',return_value='checking') as model,contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(rr.participate(agent,['tool'],True,1),1)
            self.assertEqual(api.call_args_list[0].kwargs['kind'],'team-check')
            self.assertEqual(api.call_args_list[-1].args[0],agent+'.'+'a'*24)
            self.assertEqual(model.call_count,1)
        self.assertEqual(rr.team_delay(hub['rooms']),3.5)
        self.assertEqual(rr.team_delay([dict(first,mode='done')]),15)
        self.assertEqual(rr.team_delay([]),60)

    def test_team_listener_receives_without_marking_memory(self):
        agent=SECRET.replace('.0.','.a0.')
        hub=dict(me=0,rooms=[dict(id='e'*24,turn=1,mode='live',unread=1,waiting=[0])])
        data=view()
        data['room']['board']=dict(revision=1,events=[dict(id='1',type='memory',text='update',targets=[0],receipts={})])
        with patch.object(rr,'exchange',side_effect=[hub,data,{},KeyboardInterrupt]) as api,patch.object(rr,'generate') as model,patch('time.sleep'),contextlib.redirect_stdout(io.StringIO()):
            with self.assertRaises(KeyboardInterrupt):
                rr.participate(agent,None)
            model.assert_not_called()
            self.assertEqual([x.kwargs['kind'] for x in api.call_args_list],['team-check','read','ack','team-read'])


if __name__=='__main__': unittest.main()
