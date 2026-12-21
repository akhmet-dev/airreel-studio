import unittest
from pathlib import Path
from unittest.mock import patch
import tempfile
import native


class NativeTests(unittest.TestCase):
    def test_cpu_tools(self):
        with tempfile.TemporaryDirectory() as tmp:
            for action, executable, option in [
                ('colmap', 'ns-process-data', '--no-gpu'),
                ('nerf-cpu', 'ns-train', 'cpu'),
                ('nerf', 'ns-train', 'splatfacto'),
                ('splat', 'ns-export', 'gaussian-splat')
            ]:
                with self.subTest(action=action), patch('sys.argv', ['native.py', action, tmp, '--out', tmp]), \
                        patch.object(native, 'run') as run, patch.object(native, 'executable', return_value=None):
                    native.main()
                    self.assertEqual(run.call_args.args[0], executable)
                    self.assertIn(option,run.call_args.args)

    def test_comfy_output_path_and_prompt(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            graph=root/'graph.json'
            graph.write_text('{"1":{"class_type":"CLIPTextEncode","inputs":{"text":"AIRREEL"}}}')
            with patch.object(native,'start_comfy'), patch.object(native,'urlopen') as api:
                api.return_value.read.side_effect=[b'{"prompt_id":"id1"}',
                    b'{"id1":{"outputs":{"1":{"images":[{"filename":"../test.png"}]}}}}', b'png']
                native.comfy(graph,root,'local prompt')
                self.assertIn(b'local prompt',api.call_args_list[0].args[0].data)
                self.assertEqual((root/'test.png').read_bytes(),b'png')


if __name__=='__main__':
    unittest.main()
