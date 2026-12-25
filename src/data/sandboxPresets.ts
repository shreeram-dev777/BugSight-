export interface SandboxPreset {
  id: string;
  label: string;
  code: string;
}

export const SANDBOX_PRESETS: SandboxPreset[] = [
  {
    id: 'undefined-property',
    label: 'Undefined Property Crash',
    code: `// Undefined Property Crash
const response = { user: undefined };
console.log('Rendering profile header...');
const upperName = response.user.name.toUpperCase();
console.log('Profile:', upperName);`,
  },
  {
    id: 'off-by-one',
    label: 'Off-by-One Loop Bug',
    code: `// Off-by-One Loop Bug
const tasks = [
  { title: 'Capture frame' },
  { title: 'Diff pixels' },
  { title: 'Send alert' },
];
for (let i = 0; i <= tasks.length; i++) {
  console.log('Task:', tasks[i].title);
}`,
  },
  {
    id: 'async-json-parse',
    label: 'Async JSON Parse Error',
    code: `// Async JSON Parse Error
async function loadConfig() {
  console.log('Fetching workspace config...');
  const rawPayload = '{ "port": 5173, "mode": }';
  const config = JSON.parse(rawPayload);
  console.log('Port:', config.port);
}
loadConfig();`,
  },
];
