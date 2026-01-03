const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'civilians.js');

try {
    let content = fs.readFileSync(filePath, 'utf8');

    // Strategy: Use Regex to inject 'id' where 'cid' exists.
    // Matches "cid: 1234," or "{ cid: 1234,"
    // We want to turn it into "id: '1234', cid: 1234,"

    // Case 1: cid is a number
    content = content.replace(/(\s)cid:\s*(\d+)/g, (match, prefix, cidVal) => {
        return `${prefix}id: '${cidVal}', cid: ${cidVal}`;
    });

    // Special Case: The last few items have id='CID-...' but no cid field?
    // Let's check them.
    // { id: 'CID-54321', name: ... }
    // These should probably have a valid CID too if the UI uses it.
    // UI logic: secondaryLabel = `CID: ${item.id} | DOB: ${item.dob} `;

    // So the logic effectively uses 'id' AS the 'cid' for display.
    // So ensuring 'id' exists is the primary fix.

    // The previous regex adds 'id' to anyone who has 'cid' (numeric).

    fs.writeFileSync(filePath, content, 'utf8');
    console.log('Successfully patched civilians.js');

} catch (err) {
    console.error('Error:', err);
}
