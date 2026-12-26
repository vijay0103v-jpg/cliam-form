const fs = require('fs');
const path = require('path');
const dir = path.join(process.cwd(), 'src/pages');
const files = fs.readdirSync(dir);
files.forEach(file => {
  if (file.endsWith('.jsx')) {
    const filePath = path.join(dir, file);
    let content = fs.readFileSync(filePath, 'utf8');
    content = content.replace(/className=["']bg-overlay bg-[a-z]+["']/g, 'className="bg-overlay"');
    fs.writeFileSync(filePath, content);
  }
});
console.log('Done');
