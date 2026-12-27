import importlib.util
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('installer', Path(__file__).resolve().parents[1] / 'install.py')
installer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(installer)

class InstallerTests(unittest.TestCase):
    def test_sdk_discovery_in_programdata(self):
        with tempfile.TemporaryDirectory() as root:
            candidate = installer.sdk_candidates(root, root)[0]
            candidate.parent.mkdir(parents=True)
            candidate.write_bytes(b'MZ')
            self.assertEqual(installer.find_sdk(root, root), candidate)
    def test_custom_sdk_path(self):
        with tempfile.TemporaryDirectory() as root:
            candidate = Path(root) / 'custom' / 'WorkflowIntegration.node'
            candidate.parent.mkdir()
            candidate.write_bytes(b'MZ')
            self.assertEqual(installer.find_sdk(root, root, candidate), candidate)
    def test_missing_sdk_has_actionable_error(self):
        with tempfile.TemporaryDirectory() as root:
            with self.assertRaisesRegex(RuntimeError, 'Telepites.cmd'):
                installer.find_sdk(root, root)
    def test_node_rejects_old_and_wrong_architecture(self):
        for result in ('{"major":20,"arch":"x64"}', '{"major":24,"arch":"arm64"}'):
            with patch.object(installer.subprocess, 'check_output', return_value=result):
                with self.assertRaises(RuntimeError):
                    installer.check_node('node.exe')
    def test_node_accepts_supported_runtime(self):
        with patch.object(installer.subprocess, 'check_output', return_value='{"major":22,"arch":"x64"}'):
            installer.check_node('node.exe')

if __name__ == '__main__':
    unittest.main()
