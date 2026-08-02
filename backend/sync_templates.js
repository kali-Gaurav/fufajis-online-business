const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { Resend } = require('resend');

const resend = new Resend(process.env.RESEND_API_KEY);

async function run() {
  console.log('Loading templates from artifact...');
  const mdPath = 'C:\\Users\\Gaurav Nagar\\.gemini\\antigravity\\brain\\df19f73f-6358-45d9-8ebf-f54cb78f9512\\email_templates.md';
  const content = fs.readFileSync(mdPath, 'utf8');
  
  // Extract HTML blocks
  const blocks = [...content.matchAll(/```html\n([\s\S]*?)\n```/g)].map(m => m[1]);

  if (blocks.length < 4) {
    console.error('Failed to extract all 4 templates from markdown');
    return;
  }

  const templatesToCreate = [
    { name: 'welcome', html: blocks[0] },
    { name: 'otp-verification', html: blocks[1] },
    { name: 'password-reset', html: blocks[2] },
    { name: 'order-confirmation', html: blocks[3] }
  ];

  for (const t of templatesToCreate) {
    console.log(`\nProcessing template: ${t.name}...`);
    try {
      // 1. Replace {{var}} with {{{var}}} for Resend
      let fixedHtml = t.html.replace(/\{\{([^\}]+)\}\}/g, '{{{$1}}}');
      
      // 2. Extract all variables to declare them
      const varMatches = [...fixedHtml.matchAll(/\{\{\{([^\}]+)\}\}\}/g)].map(m => m[1]);
      const uniqueVars = [...new Set(varMatches)];
      
      const variablesList = uniqueVars.map(v => ({
        key: v,
        type: 'string', // Default everything to string for simplicity
        fallbackValue: ''
      }));

      console.log(`Extracted variables:`, uniqueVars);

      const response = await resend.templates.create({
         name: t.name,
         html: fixedHtml,
         variables: variablesList
      });
      console.log(`Successfully created ${t.name}:`, response);
    } catch (err) {
      console.error(`Failed to create ${t.name}:`, err.message);
    }
  }
}

run();
