const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const npmPath = 'C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npm-cli.js';
const logFile = path.join(process.cwd(), 'npm-install-output.log');
const logStream = fs.createWriteStream(logFile, { flags: 'w' });

console.log('========================================');
console.log('Starting npm install...');
console.log('Time:', new Date().toISOString());
console.log('Log file:', logFile);
console.log('========================================');

const env = { ...process.env };
env.PATH = 'C:\\Program Files\\nodejs;' + env.PATH;

const child = spawn('node', [npmPath, 'install', '--no-audit', '--no-fund'], {
  cwd: process.cwd(),
  env: env,
  stdio: ['ignore', 'pipe', 'pipe']
});

child.stdout.on('data', (data) => {
  const str = data.toString();
  process.stdout.write(str);
  logStream.write(str);
});

child.stderr.on('data', (data) => {
  const str = data.toString();
  process.stderr.write(str);
  logStream.write(str);
});

child.on('exit', (code, signal) => {
  console.log('========================================');
  console.log('npm install finished');
  console.log('Exit code:', code);
  console.log('Signal:', signal);
  console.log('Time:', new Date().toISOString());
  console.log('========================================');
  
  logStream.end(() => {
    // Check node_modules
    try {
      const items = fs.readdirSync('node_modules');
      console.log('node_modules items count:', items.length);
      if (items.length > 0) {
        console.log('First 20 items:');
        items.slice(0, 20).forEach(item => console.log('  -', item));
      } else {
        console.log('WARNING: node_modules is empty!');
      }
    } catch(e) {
      console.log('Error checking node_modules:', e.message);
    }
    
    process.exit(code || 0);
  });
});

child.on('error', (err) => {
  console.error('Failed to start npm install:', err.message);
  logStream.end();
  process.exit(1);
});

// Handle parent process termination
process.on('SIGINT', () => {
  console.log('\nReceived SIGINT, killing child process...');
  child.kill('SIGINT');
});
