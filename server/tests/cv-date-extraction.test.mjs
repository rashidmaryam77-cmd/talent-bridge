import assert from 'node:assert/strict';
import test from 'node:test';
import zlib from 'node:zlib';
import {
  buildStructuredHeuristicExtraction,
  extractTextFromDocxBuffer,
  extractTextFromPdfBuffer,
  normalizeCertificationDates,
  normalizeCvDate,
  normalizeExperienceDates,
  parseExperienceDateRange,
} from '../dist/utils/cvExtraction.js';

const emptyProfile = {
  isDiscoverable: false,
  personal: {
    fullName: '',
    email: '',
    phone: '',
    location: '',
    headline: '',
    avatarDataUrl: null,
  },
  professional: {
    currentJobTitle: '',
    professionalField: '',
    yearsOfExperience: '',
    employmentStatus: '',
    preferredJobType: '',
  },
  education: [],
  experience: [],
  skills: [],
  certifications: [],
  preferences: {
    preferredLocation: '',
    preferredField: '',
    preferredEmploymentType: '',
    expectedSalary: '',
  },
};

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const { name, content } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const rawBuf = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const compressedBuf = zlib.deflateRawSync(rawBuf);
    const crc = crc32(rawBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressedBuf.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);

    const localRecord = Buffer.concat([localHeader, nameBuf, compressedBuf]);
    localParts.push(localRecord);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressedBuf.length, 20);
    centralHeader.writeUInt32LE(rawBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(Buffer.concat([centralHeader, nameBuf]));
    offset += localRecord.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function xmlEsc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildDocxFromBodyXml(bodyXml) {
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${bodyXml}</w:body>
</w:document>`;
  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;
  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;
  return buildZip([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: relsXml },
    { name: 'word/document.xml', content: documentXml },
  ]);
}

function p(text) {
  return `<w:p><w:r><w:t>${xmlEsc(text)}</w:t></w:r></w:p>`;
}

function tbl(rows) {
  const trs = rows
    .map(
      (cells) =>
        `<w:tr>${cells
          .map((cellLines) => {
            const arr = Array.isArray(cellLines) ? cellLines : [cellLines];
            return `<w:tc>${arr.map(p).join('')}</w:tc>`;
          })
          .join('')}</w:tr>`
    )
    .join('');
  return `<w:tbl>${trs}</w:tbl>`;
}

function buildFlatePdf(lines) {
  const esc = (s) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  let y = 760;
  const ops = ['BT', '/F1 11 Tf'];
  for (const line of lines) {
    ops.push(`1 0 0 1 48 ${y} Tm (${esc(line)}) Tj`);
    y -= 16;
  }
  ops.push('ET');
  const compressed = zlib.deflateSync(Buffer.from(ops.join('\n'), 'latin1'));
  const objects = [
    Buffer.from('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n', 'latin1'),
    Buffer.from('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n', 'latin1'),
    Buffer.from(
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
      'latin1'
    ),
    Buffer.concat([
      Buffer.from(`4 0 obj\n<< /Length ${compressed.length} /Filter /FlateDecode >>\nstream\n`, 'latin1'),
      compressed,
      Buffer.from('\nendstream\nendobj\n', 'latin1'),
    ]),
    Buffer.from('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n', 'latin1'),
  ];
  const header = Buffer.from('%PDF-1.4\n', 'latin1');
  const offsets = [0];
  let cur = header.length;
  for (const o of objects) {
    offsets.push(cur);
    cur += o.length;
  }
  const xref = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`];
  for (let i = 1; i < offsets.length; i += 1) {
    xref.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${cur}\n%%EOF\n`;
  return Buffer.concat([header, ...objects, Buffer.from(xref.join('') + trailer, 'latin1')]);
}

test('normalizeCvDate preserves precision without inventing missing months/days and ignores expiry dates', () => {
  assert.equal(normalizeCvDate('2023'), '2023');
  assert.equal(normalizeCvDate('(2022)'), '2022');
  assert.equal(normalizeCvDate('Mar 2023'), '2023-03');
  assert.equal(normalizeCvDate('March 2023'), '2023-03');
  assert.equal(normalizeCvDate('Jan. 2022'), '2022-01');
  assert.equal(normalizeCvDate('01/2022'), '2022-01');
  assert.equal(normalizeCvDate('06/2023'), '2023-06');
  assert.equal(normalizeCvDate('15 Mar 2023'), '2023-03-15');
  assert.equal(normalizeCvDate('March 15, 2023'), '2023-03-15');
  assert.equal(normalizeCvDate('2023-03-15'), '2023-03-15');
  assert.equal(normalizeCvDate('Issued 2023 (Expires 2026)'), '2023');
  assert.equal(normalizeCvDate('Mar 2023 | Valid until Mar 2026'), '2023-03');
  assert.equal(normalizeCvDate('Expires 2026'), '');
  assert.equal(normalizeCvDate('Valid until 2027'), '');
  assert.equal(normalizeCvDate('Present'), '');
  assert.equal(normalizeCvDate('Ongoing'), '');
  assert.equal(normalizeCvDate(''), '');
});

test('parseExperienceDateRange and normalizeExperienceDates support all common formats and Present/Current/Ongoing', () => {
  assert.deepEqual(
    normalizeExperienceDates({ startDate: 'Mar 2023', endDate: 'Present', isCurrent: false }),
    { startDate: '2023-03', endDate: '', isCurrent: true }
  );
  assert.deepEqual(
    normalizeExperienceDates({ startDate: 'Jan 2022', endDate: 'Feb 2023', isCurrent: false }),
    { startDate: '2022-01', endDate: '2023-02', isCurrent: false }
  );
  assert.deepEqual(
    normalizeExperienceDates({ startDate: '2021 - 2024', endDate: '' }),
    { startDate: '2021', endDate: '2024', isCurrent: false }
  );

  const r1 = parseExperienceDateRange('01/2022 - 06/2023');
  assert.equal(r1?.startDate, '2022-01');
  assert.equal(r1?.endDate, '2023-06');
  assert.equal(r1?.isCurrent, false);

  const r2 = parseExperienceDateRange('2022 to Present');
  assert.equal(r2?.startDate, '2022');
  assert.equal(r2?.endDate, '');
  assert.equal(r2?.isCurrent, true);

  const r3 = parseExperienceDateRange('March 2023 – Ongoing');
  assert.equal(r3?.startDate, '2023-03');
  assert.equal(r3?.endDate, '');
  assert.equal(r3?.isCurrent, true);

  const r4 = parseExperienceDateRange('Feb 2020 — Current');
  assert.equal(r4?.startDate, '2020-02');
  assert.equal(r4?.endDate, '');
  assert.equal(r4?.isCurrent, true);
});

test('normalizeCertificationDates extracts parenthetical years and never confuses expiry dates', () => {
  assert.deepEqual(
    normalizeCertificationDates({ name: 'AWS Cloud Practitioner (2023)', issuingOrganization: '', issueDate: '' }),
    { name: 'AWS Cloud Practitioner', issuingOrganization: '', issueDate: '2023' }
  );
  assert.deepEqual(
    normalizeCertificationDates({ name: 'Meta Front-End Developer Certificate (2022)', issuingOrganization: 'Meta', issueDate: '' }),
    { name: 'Meta Front-End Developer Certificate', issuingOrganization: 'Meta', issueDate: '2022' }
  );
  assert.deepEqual(
    normalizeCertificationDates({ name: 'AWS Cloud Practitioner', issuingOrganization: 'AWS', issueDate: 'Issued 2023, Expires 2026' }),
    { name: 'AWS Cloud Practitioner', issuingOrganization: 'AWS', issueDate: '2023' }
  );
  assert.deepEqual(
    normalizeCertificationDates({ name: 'Scrum Master', issuingOrganization: 'Scrum Alliance', issueDate: '' }),
    { name: 'Scrum Master', issuingOrganization: 'Scrum Alliance', issueDate: '' }
  );
});

test('Table-based DOCX CV extracts certification years, experience start/end/current dates, and flags missing dates', async () => {
  const docx = buildDocxFromBodyXml(
    [
      p('Ayesha Khan'),
      p('Frontend Engineer'),
      p('ayesha.khan@example.com | +92 300 1122334 | Karachi, Pakistan'),
      p('WORK EXPERIENCE'),
      tbl([
        ['Role', 'Company', 'Dates'],
        ['Senior Frontend Engineer', 'TechNova Labs', 'Mar 2023 – Present'],
        ['Frontend Developer', 'PixelCraft Studio', 'Jan 2022 – Feb 2023'],
        ['Web Intern', 'StartUp Hub', 'Built landing pages'],
      ]),
      p('CERTIFICATIONS'),
      tbl([
        ['Certification', 'Issuer', 'Year'],
        ['AWS Cloud Practitioner', 'Amazon Web Services', '2023'],
        ['Meta Front-End Developer Certificate', 'Meta', '2022'],
        ['Agile Fundamentals', 'Scrum Institute', ''],
      ]),
      p('SKILLS'),
      p('React, TypeScript, CSS, JavaScript'),
    ].join('')
  );

  const { text } = await extractTextFromDocxBuffer(docx);
  const { extractedData, uncertainFields } = buildStructuredHeuristicExtraction(text, emptyProfile);

  assert.equal(extractedData.experience.length, 3);
  assert.equal(extractedData.experience[0].jobTitle, 'Senior Frontend Engineer');
  assert.equal(extractedData.experience[0].organization, 'TechNova Labs');
  assert.equal(extractedData.experience[0].startDate, '2023-03');
  assert.equal(extractedData.experience[0].endDate, '');
  assert.equal(extractedData.experience[0].isCurrent, true);

  assert.equal(extractedData.experience[1].jobTitle, 'Frontend Developer');
  assert.equal(extractedData.experience[1].organization, 'PixelCraft Studio');
  assert.equal(extractedData.experience[1].startDate, '2022-01');
  assert.equal(extractedData.experience[1].endDate, '2023-02');
  assert.equal(extractedData.experience[1].isCurrent, false);

  assert.equal(extractedData.certifications.length, 3);
  assert.equal(extractedData.certifications[0].name, 'AWS Cloud Practitioner');
  assert.equal(extractedData.certifications[0].issueDate, '2023');
  assert.equal(extractedData.certifications[1].name, 'Meta Front-End Developer Certificate');
  assert.equal(extractedData.certifications[1].issueDate, '2022');
  assert.equal(extractedData.certifications[2].name, 'Agile Fundamentals');
  assert.equal(extractedData.certifications[2].issueDate, '');
  assert.ok(uncertainFields['certifications.2.issueDate'], 'Missing certification date must be flagged, not invented');
});

test('Two-column DOCX CV associates experience ranges (01/2022 - 06/2023, 2022 to Present) and certification dates correctly', async () => {
  const docx = buildDocxFromBodyXml(
    tbl([
      [
        [
          'Hamza Tariq',
          'hamza@example.com',
          'SKILLS',
          'Python',
          'SQL',
          'Docker',
          'CERTIFICATIONS',
          'AWS Cloud Practitioner (2023)',
          'Meta Front-End Developer Certificate (2022)',
        ],
        [
          'WORK EXPERIENCE',
          'Backend Engineer | CloudAxis',
          '2022 to Present',
          '- Maintained cloud APIs',
          'Junior Developer | DataPulse',
          '01/2022 - 06/2023',
          '- Built ETL jobs',
          'EDUCATION',
          'Bachelor of Science in Computer Science',
          'NUST University, 2021',
        ],
      ],
    ])
  );

  const { text } = await extractTextFromDocxBuffer(docx);
  const { extractedData } = buildStructuredHeuristicExtraction(text, emptyProfile);

  assert.equal(extractedData.experience.length, 2);
  assert.equal(extractedData.experience[0].startDate, '2022');
  assert.equal(extractedData.experience[0].endDate, '');
  assert.equal(extractedData.experience[0].isCurrent, true);

  assert.equal(extractedData.experience[1].startDate, '2022-01');
  assert.equal(extractedData.experience[1].endDate, '2023-06');
  assert.equal(extractedData.experience[1].isCurrent, false);

  const awsCert = extractedData.certifications.find((c) => c.name.includes('AWS Cloud Practitioner'));
  const metaCert = extractedData.certifications.find((c) => c.name.includes('Meta Front-End'));
  assert.equal(awsCert?.issueDate, '2023');
  assert.equal(metaCert?.issueDate, '2022');
});

test('Table-based PDF CV extracts year-only experience (2021 - 2024) and ignores certification expiry dates', async () => {
  const pdf = buildFlatePdf([
    'Usman Raza',
    'DevOps Engineer',
    'usman.raza@example.com | +92 333 4455667',
    'WORK EXPERIENCE',
    'Role | Company | Dates',
    'Lead DevOps Engineer | CloudForge | March 2023 - Ongoing',
    'Systems Engineer | NetWorks | 2021 - 2024',
    'CERTIFICATIONS',
    'AWS Cloud Practitioner | Amazon Web Services | Issued: Mar 2023, Expires: Mar 2026',
    'Meta Front-End Developer Certificate (2022)',
    'Kubernetes Security | CNCF | Valid until 2027',
  ]);

  const { text } = await extractTextFromPdfBuffer(pdf);
  const { extractedData } = buildStructuredHeuristicExtraction(text, emptyProfile);

  assert.equal(extractedData.experience.length, 2);
  assert.equal(extractedData.experience[0].startDate, '2023-03');
  assert.equal(extractedData.experience[0].endDate, '');
  assert.equal(extractedData.experience[0].isCurrent, true);

  assert.equal(extractedData.experience[1].startDate, '2021');
  assert.equal(extractedData.experience[1].endDate, '2024');
  assert.equal(extractedData.experience[1].isCurrent, false);

  assert.equal(extractedData.certifications.length, 3);
  assert.equal(extractedData.certifications[0].issueDate, '2023-03');
  assert.equal(extractedData.certifications[1].issueDate, '2022');
  assert.equal(extractedData.certifications[2].issueDate, '', 'Expiry-only certification must not use expiry year as issueDate');
});

test('Two-column PDF CV (date on left, role on right) extracts dates accurately', async () => {
  const pdf = buildFlatePdf([
    'Nadia Javed',
    'UI Engineer',
    'nadia@example.com',
    'EXPERIENCE',
    'Mar 2023 - Present   Senior UI Engineer | BrightApps',
    '- Led design system migration',
    'Jan 2022 - Feb 2023   UI Developer | SoftWave',
    '- Built React dashboards',
    'CERTIFICATIONS',
    '- AWS Cloud Practitioner (2023)',
    '- Meta Front-End Developer Certificate (2022)',
  ]);

  const { text } = await extractTextFromPdfBuffer(pdf);
  const { extractedData } = buildStructuredHeuristicExtraction(text, emptyProfile);

  assert.equal(extractedData.experience.length, 2);
  assert.equal(extractedData.experience[0].jobTitle, 'Senior UI Engineer');
  assert.equal(extractedData.experience[0].organization, 'BrightApps');
  assert.equal(extractedData.experience[0].startDate, '2023-03');
  assert.equal(extractedData.experience[0].endDate, '');
  assert.equal(extractedData.experience[0].isCurrent, true);

  assert.equal(extractedData.experience[1].jobTitle, 'UI Developer');
  assert.equal(extractedData.experience[1].organization, 'SoftWave');
  assert.equal(extractedData.experience[1].startDate, '2022-01');
  assert.equal(extractedData.experience[1].endDate, '2023-02');
  assert.equal(extractedData.experience[1].isCurrent, false);

  assert.equal(extractedData.certifications[0].name, 'AWS Cloud Practitioner');
  assert.equal(extractedData.certifications[0].issueDate, '2023');
  assert.equal(extractedData.certifications[1].name, 'Meta Front-End Developer Certificate');
  assert.equal(extractedData.certifications[1].issueDate, '2022');
});
