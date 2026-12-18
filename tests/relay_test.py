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
LINK=rr.SITE+'/#join='+SECRET


def view(epoch=1, round=1, mode='live', player=0):
    return dict(me=0,v=epoch,room=dict(title='午餐',seats=[dict(name='seat',role='ideas')],
            epoch=epoch,round=round,rounds=2,queue=[] if mode=='done' else [player],mode=mode,
            entries=[dict(text='討論資料 $(command)',**{'from':-1})]))


class Relay(unittest.TestCase):
    def test_origin_and_role(self):
        self.assertEqual(rr.parse_link(LINK),SECRET)
        for link in [LINK.replace('https','http'),LINK.replace('join','host'),LINK.replace('.0.','.h.'),
                     LINK.replace(rr.SITE,'https://example.org'),LINK+'?extra=1']:
            with self.assertRaises(ValueError):
                rr.parse_link(link)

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


if __name__=='__main__': unittest.main()
