import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import { createWorker } from 'tesseract.js';
import type {
  CertificationItemDto,
  EducationItemDto,
  JobSeekerProfileDto,
  WorkExperienceItemDto,
} from '../services/profile.service.js';

export interface ExtractedCvReviewDto {
  personal: {
    fullName: string;
    professionalTitle: string;
    email: string;
    phone: string;
    location: string;
    yearsOfExperience: string;
  };
  education: EducationItemDto[];
  experience: WorkExperienceItemDto[];
  skills: Array<{ name: string; origin: 'extracted' | 'manual' }>;
  certifications: CertificationItemDto[];
}

export interface DocumentTextExtractionResult {
  text: string;
  usedOcr: boolean;
  ocrWarning?: string;
}

const MIN_SELECTABLE_TEXT_CHARS = 40;
const MAX_OCR_PAGES = 3;
const OCR_TIMEOUT_MS = 25_000;

/**
 * Broad cross-domain skill lexicon used with word-boundary matching so skills
 * written in sentences, project descriptions, or bullet points are captured
 * accurately without false substring collisions (e.g. "Java" vs "JavaScript").
 */
const CROSS_DOMAIN_SKILLS: string[] = [
  // Healthcare & Nursing
  'Patient Care',
  'Clinical Assessment',
  'Emergency Nursing',
  'Medication Administration',
  'ICU Monitoring',
  'Critical Care',
  'Triage & Trauma Care',
  'Triage',
  'IV Therapy',
  'Electronic Health Records',
  'EHR',
  'EMR',
  'Infection Control',
  'Wound Care',
  'Phlebotomy',
  'Vital Signs Monitoring',
  'Pediatric Care',
  'Surgical Assistance',
  'BLS',
  'ACLS',
  'PALS',
  'HIPAA Compliance',
  'Clinical Documentation',
  'Patient Education',
  'Medical Coding',
  'Pharmacy Operations',
  'Radiology',
  'Laboratory Diagnostics',
  // Programming Languages
  'JavaScript',
  'TypeScript',
  'Python',
  'Java',
  'C++',
  'C#',
  'Go',
  'Rust',
  'PHP',
  'Ruby',
  'Kotlin',
  'Swift',
  'Dart',
  'Scala',
  'R',
  'MATLAB',
  'SQL',
  'HTML',
  'CSS',
  'Sass',
  'Bash',
  'PowerShell',
  // Frontend & Mobile
  'React',
  'React Native',
  'Next.js',
  'Vue.js',
  'Angular',
  'Svelte',
  'Tailwind CSS',
  'Bootstrap',
  'Redux',
  'Flutter',
  'Android Development',
  'iOS Development',
  'Responsive Design',
  'UI/UX Design',
  'Figma',
  'Adobe XD',
  // Backend & APIs
  'Node.js',
  'Express.js',
  'NestJS',
  'Django',
  'Flask',
  'FastAPI',
  'Spring Boot',
  'ASP.NET',
  '.NET',
  'Laravel',
  'GraphQL',
  'REST API',
  'Microservices',
  'Prisma',
  'Hibernate',
  // Databases
  'PostgreSQL',
  'MySQL',
  'SQLite',
  'MongoDB',
  'Redis',
  'Oracle Database',
  'SQL Server',
  'Firebase',
  'Supabase',
  // Cloud, DevOps & Tools
  'Docker',
  'Kubernetes',
  'AWS',
  'Azure',
  'Google Cloud',
  'GCP',
  'Linux',
  'Git',
  'GitHub',
  'GitLab',
  'CI/CD',
  'Jenkins',
  'Terraform',
  'Nginx',
  'Cybersecurity',
  'Network Security',
  'Unit Testing',
  'Jest',
  'Playwright',
  'Cypress',
  'Selenium',
  // Data Science & AI
  'Data Analysis',
  'Data Science',
  'Machine Learning',
  'Deep Learning',
  'Natural Language Processing',
  'Computer Vision',
  'TensorFlow',
  'PyTorch',
  'Scikit-learn',
  'Pandas',
  'NumPy',
  'Power BI',
  'Tableau',
  'Microsoft Excel',
  'Excel',
  'Statistics',
  'ETL',
  // Engineering
  'AutoCAD',
  'SolidWorks',
  'Revit',
  'ANSYS',
  'Civil 3D',
  'Structural Analysis',
  'PLC Programming',
  'Embedded Systems',
  'Circuit Design',
  'PCB Design',
  'CAD',
  'Quality Assurance',
  // Business, Finance, Education & Management
  'Project Management',
  'Agile',
  'Scrum',
  'Jira',
  'Business Analysis',
  'Product Management',
  'Financial Modeling',
  'Accounting',
  'QuickBooks',
  'SAP',
  'Digital Marketing',
  'SEO',
  'Content Writing',
  'Curriculum Design',
  'Lesson Planning',
  'Classroom Management',
  'Academic Research',
  'Human Resources',
  'Recruitment',
  'Customer Service',
  'Communication',
  'Leadership',
  'Problem Solving',
  'Teamwork',
  'Time Management',
];

const KNOWN_CITIES = [
  'Islamabad',
  'Rawalpindi',
  'Lahore',
  'Karachi',
  'Peshawar',
  'Faisalabad',
  'Multan',
  'Quetta',
  'Sialkot',
  'Gujranwala',
  'Hyderabad',
  'Abbottabad',
  'Bahawalpur',
  'Dubai',
  'Abu Dhabi',
  'Riyadh',
  'Jeddah',
  'Doha',
  'London',
  'Manchester',
  'Toronto',
  'Vancouver',
  'New York',
  'San Francisco',
  'Austin',
  'Seattle',
  'Chicago',
  'Boston',
  'Berlin',
  'Amsterdam',
  'Singapore',
  'Sydney',
  'Melbourne',
  'Remote',
];

const WORD_NUMBERS: Record<string, string> = {
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10',
  eleven: '11',
  twelve: '12',
  fifteen: '15',
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWordBoundarySkill(text: string, skill: string): boolean {
  const escaped = escapeRegExp(skill);
  // Use non-alphanumeric boundary checks so symbols like C++, C#, .NET, Node.js match cleanly
  const pattern = new RegExp(`(^|[^a-zA-Z0-9+#.])${escaped}(?=$|[^a-zA-Z0-9+#])`, 'i');
  return pattern.test(text);
}

function cleanDocumentText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u00A0/g, ' ')
    .replace(/^\s*--\s*\d+\s+of\s+\d+\s*--\s*$/gm, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Fallback ONLY for minimal synthetic test PDFs (without an xref table) where
 * pdf-parse throws a format error.
 */
function extractLegacyRawPdfLiterals(buffer: Buffer): string {
  try {
    const rawLatin = buffer.toString('latin1');
    const chunks: string[] = [];
    const textMatches = rawLatin.matchAll(/\(([^()\\]{3,300})\)\s*Tj/g);
    for (const match of textMatches) {
      const cleaned = match[1].replace(/[^\x20-\x7E]/g, ' ').trim();
      if (cleaned) chunks.push(cleaned);
    }
    return cleanDocumentText(chunks.join('\n'));
  } catch {
    return '';
  }
}

async function runTesseractOcrOnImages(
  images: Buffer[]
): Promise<{ text: string; warning?: string }> {
  if (images.length === 0) {
    return { text: '', warning: 'No page images could be rendered for OCR.' };
  }

  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let settled = false;

  let rejectWorkerError!: (err: Error) => void;
  const workerErrorPromise = new Promise<never>((_, reject) => {
    rejectWorkerError = reject;
  });

  try {
    const ocrPromise = (async () => {
      const created = await createWorker('eng', 1, {
        cachePath: path.join(os.tmpdir(), 'talentbridge-tesseract-cache'),
        errorHandler: (err: unknown) => {
          rejectWorkerError(
            err instanceof Error ? err : new Error(String(err))
          );
        },
      });
      if (settled) {
        await created.terminate().catch(() => undefined);
        return '';
      }
      worker = created;
      const pageTexts: string[] = [];
      for (const img of images.slice(0, MAX_OCR_PAGES)) {
        const result = await created.recognize(img);
        const pageText = result.data?.text?.trim();
        if (pageText) {
          pageTexts.push(pageText);
        }
      }
      return cleanDocumentText(pageTexts.join('\n\n'));
    })();

    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error('OCR timed out'));
      }, OCR_TIMEOUT_MS);
    });

    const text = await Promise.race([
      ocrPromise,
      workerErrorPromise,
      timeoutPromise,
    ]);
    return { text };
  } catch (error) {
    const message =
      error instanceof Error && error.message === 'OCR timed out'
        ? 'OCR took too long on this scanned PDF; please review or enter missing fields manually.'
        : 'OCR could not read text from this scanned PDF (check that the scan is clear or upload a text-based PDF/DOCX).';
    return { text: '', warning: message };
  } finally {
    settled = true;
    if (timer) clearTimeout(timer);
    if (worker) {
      await (worker as Awaited<ReturnType<typeof createWorker>>)
        .terminate()
        .catch(() => undefined);
    }
  }
}

/**
 * Extracts text from PDF buffers using `pdf-parse` (Apache-2.0).
 * Automatically runs `tesseract.js` (Apache-2.0) OCR when a PDF appears to be
 * scanned (little or no selectable text).
 */
export async function extractTextFromPdfBuffer(
  buffer: Buffer
): Promise<DocumentTextExtractionResult> {
  let parser: PDFParse | null = null;
  try {
    parser = new PDFParse({ data: new Uint8Array(buffer) });
    const textResult = await parser.getText();
    const extracted = cleanDocumentText(textResult.text || '');

    if (extracted.length >= MIN_SELECTABLE_TEXT_CHARS) {
      return { text: extracted, usedOcr: false };
    }

    // Little or no selectable text — likely a scanned/image PDF; attempt free local OCR with Tesseract.js
    const imageBuffers: Buffer[] = [];
    try {
      const screenshotResult = await parser.getScreenshot({
        first: MAX_OCR_PAGES,
        scale: 2,
        imageBuffer: true,
        imageDataUrl: false,
      });
      for (const page of screenshotResult.pages) {
        if (page.data && page.data.length > 0) {
          imageBuffers.push(Buffer.from(page.data));
        }
      }
    } catch {
      // Fallback to extracting embedded images directly if screenshot rendering fails
      try {
        const embeddedResult = await parser.getImage({
          first: MAX_OCR_PAGES,
          imageBuffer: true,
          imageDataUrl: false,
          imageThreshold: 120,
        });
        for (const page of embeddedResult.pages) {
          for (const img of page.images) {
            if (img.data && img.data.length > 0) {
              imageBuffers.push(Buffer.from(img.data));
            }
          }
        }
      } catch {
        // Ignore and proceed to warning below
      }
    }

    if (imageBuffers.length > 0) {
      const ocr = await runTesseractOcrOnImages(imageBuffers);
      if (ocr.text.length > extracted.length) {
        return {
          text: ocr.text,
          usedOcr: true,
          ocrWarning: ocr.warning,
        };
      }
      return {
        text: extracted,
        usedOcr: true,
        ocrWarning: ocr.warning,
      };
    }

    // If pdf-parse produced nothing and no images were found, try raw literal fallback for minimal synthetic PDFs
    const literalFallback = extractLegacyRawPdfLiterals(buffer);
    if (literalFallback.length > extracted.length) {
      return { text: literalFallback, usedOcr: false };
    }

    return { text: extracted, usedOcr: false };
  } catch {
    // Graceful fallback for minimal synthetic PDF fixtures (e.g. xref-less single-object PDFs in tests)
    const fallback = extractLegacyRawPdfLiterals(buffer);
    return { text: fallback, usedOcr: false };
  } finally {
    if (parser) {
      await parser.destroy().catch(() => undefined);
    }
  }
}

function decodeXmlEntities(xml: string): string {
  return xml
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function readZipXmlEntries(
  buffer: Buffer,
  entryPredicate: (name: string) => boolean
): Array<{ name: string; xml: string }> {
  const results: Array<{ name: string; xml: string }> = [];
  try {
    let eocdOffset = -1;
    const minSearch = Math.max(0, buffer.length - 65557);
    for (let i = buffer.length - 22; i >= minSearch; i -= 1) {
      if (buffer.readUInt32LE(i) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) return results;

    const centralDirSize = buffer.readUInt32LE(eocdOffset + 12);
    const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);
    if (centralDirOffset + centralDirSize > buffer.length) return results;

    let cursor = centralDirOffset;
    const end = centralDirOffset + centralDirSize;

    while (cursor + 46 <= end && buffer.readUInt32LE(cursor) === 0x02014b50) {
      const compressionMethod = buffer.readUInt16LE(cursor + 10);
      const compressedSize = buffer.readUInt32LE(cursor + 20);
      const fileNameLength = buffer.readUInt16LE(cursor + 28);
      const extraLength = buffer.readUInt16LE(cursor + 30);
      const commentLength = buffer.readUInt16LE(cursor + 32);
      const localHeaderOffset = buffer.readUInt32LE(cursor + 42);

      const entryName = buffer
        .subarray(cursor + 46, cursor + 46 + fileNameLength)
        .toString('utf8');
      cursor += 46 + fileNameLength + extraLength + commentLength;

      if (!entryPredicate(entryName)) continue;
      if (
        localHeaderOffset + 30 > buffer.length ||
        buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50
      ) {
        continue;
      }

      const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
      const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const dataEnd = dataStart + compressedSize;
      if (dataEnd > buffer.length || dataEnd <= dataStart) continue;

      const compressed = buffer.subarray(dataStart, dataEnd);
      const xmlBuf =
        compressionMethod === 8
          ? zlib.inflateRawSync(compressed)
          : compressionMethod === 0
            ? compressed
            : null;
      if (!xmlBuf) continue;

      results.push({ name: entryName, xml: xmlBuf.toString('utf8') });
    }
  } catch {
    // Ignore malformed zip streams
  }
  return results;
}

/**
 * Extracts text from DOCX headers/footers (where resume templates often place
 * name, email, and phone number) by reading the ZIP Central Directory.
 */
function extractDocxHeadersAndFooters(buffer: Buffer): string {
  const entries = readZipXmlEntries(buffer, (name) =>
    /^word\/(header|footer)\d*\.xml$/i.test(name)
  );
  const parts: string[] = [];
  for (const { xml } of entries) {
    const text = decodeXmlEntities(
      xml
        .replace(/<w:br[^>]*\/>/g, '\n')
        .replace(/<\/w:p>/g, '\n')
        .replace(/<\/w:tc>/g, ' | ')
        .replace(/<[^>]+>/g, ' ')
    )
      .replace(/[ \t]+/g, ' ')
      .trim();
    if (text) parts.push(text);
  }
  return cleanDocumentText(parts.join('\n'));
}

/**
 * Extracts structured DOCX body text while preserving compact data-table rows
 * (e.g., Role | Company | Dates or Certification | Issuer | Year) on single
 * pipe-delimited lines, and keeping multi-paragraph two-column layout cells
 * stacked in reading order.
 */
function extractDocxStructuredTablesBody(buffer: Buffer): string {
  const entries = readZipXmlEntries(buffer, (name) => name === 'word/document.xml');
  if (entries.length === 0) return '';
  const xml = entries[0].xml;
  if (!/<w:tbl[\s>]/i.test(xml)) return '';

  const extractParagraphsFromXml = (chunk: string): string[] => {
    const paragraphs: string[] = [];
    const pMatches = chunk.matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/gi);
    for (const pm of pMatches) {
      const text = decodeXmlEntities(
        pm[1]
          .replace(/<w:tab[^>]*\/>/g, '   ')
          .replace(/<w:br[^>]*\/>/g, '\n')
          .replace(/<[^>]+>/g, '')
      )
        .replace(/[ \t]+/g, ' ')
        .trim();
      if (text) paragraphs.push(text);
    }
    return paragraphs;
  };

  // Replace each <w:tbl>...</w:tbl> block with structured text
  const transformed = xml.replace(/<w:tbl\b[^>]*>([\s\S]*?)<\/w:tbl>/gi, (_full, tblInner: string) => {
    const rowLines: string[] = [];
    const rowMatches = tblInner.matchAll(/<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/gi);
    for (const rm of rowMatches) {
      const cells: string[][] = [];
      const cellMatches = rm[1].matchAll(/<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/gi);
      for (const cm of cellMatches) {
        cells.push(extractParagraphsFromXml(cm[1]));
      }
      if (cells.length === 0) continue;

      const maxParasInCell = Math.max(...cells.map((c) => c.length));
      if (cells.length >= 2 && maxParasInCell <= 2) {
        // Compact data-table row (e.g., Role | Company | Dates or Cert | Issuer | Year)
        const joined = cells
          .map((c) => c.join(' ').trim())
          .filter(Boolean)
          .join(' | ');
        if (joined) rowLines.push(joined);
      } else {
        // Two-column / layout table: emit each column's paragraphs in order
        for (const cellParas of cells) {
          for (const para of cellParas) {
            rowLines.push(para);
          }
        }
      }
    }
    return `<w:p><w:r><w:t>${rowLines
      .join('\n')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')}</w:t></w:r></w:p>`;
  });

  const bodyMatch = transformed.match(/<w:body\b[^>]*>([\s\S]*?)<\/w:body>/i);
  const target = bodyMatch ? bodyMatch[1] : transformed;
  const lines = extractParagraphsFromXml(target);
  return cleanDocumentText(lines.join('\n'));
}

/**
 * Extracts text from DOCX buffers using `mammoth` (BSD-2-Clause), enriched with
 * table-row preservation for tabular CVs and any header/footer contact lines
 * stored in `word/header*.xml` / `word/footer*.xml`.
 */
export async function extractTextFromDocxBuffer(
  buffer: Buffer
): Promise<DocumentTextExtractionResult> {
  try {
    const result = await mammoth.extractRawText({ buffer });
    const mammothText = cleanDocumentText(result.value || '');
    const structuredTableText = extractDocxStructuredTablesBody(buffer);
    const bodyText =
      structuredTableText.length >= mammothText.length * 0.7 && structuredTableText.length > 0
        ? structuredTableText
        : mammothText;
    const headerFooterText = extractDocxHeadersAndFooters(buffer);

    if (headerFooterText && !bodyText.includes(headerFooterText)) {
      return {
        text: cleanDocumentText(`${headerFooterText}\n${bodyText}`),
        usedOcr: false,
      };
    }
    return { text: bodyText, usedOcr: false };
  } catch {
    return { text: '', usedOcr: false };
  }
}

type CvSectionKey =
  | 'header'
  | 'summary'
  | 'skills'
  | 'education'
  | 'experience'
  | 'projects'
  | 'certifications'
  | 'other';

function classifySectionHeading(line: string): CvSectionKey | null {
  const cleaned = line
    .replace(/^[\d.\s•▪*\-–—]+/, '')
    .replace(/[:\-–—_]+$/, '')
    .trim();
  if (!cleaned || cleaned.length > 48 || cleaned.split(/\s+/).length > 5) {
    return null;
  }
  const lower = cleaned.toLowerCase();

  if (
    /^(summary|professional summary|career summary|profile|about me|career objective|objective|executive summary)$/.test(
      lower
    )
  ) {
    return 'summary';
  }
  if (
    /^(skills|technical skills|core skills|key skills|skills & competencies|core competencies|competencies|technologies|tools & technologies|technical stack|tech stack|clinical skills|areas of expertise|expertise|proficiencies|programming languages)$/.test(
      lower
    )
  ) {
    return 'skills';
  }
  if (
    /^(education|academic background|academic qualifications|qualifications|education & training|educational background)$/.test(
      lower
    )
  ) {
    return 'education';
  }
  if (
    /^(experience|work experience|professional experience|employment history|career history|work history|clinical experience|relevant experience|internships|internship experience)$/.test(
      lower
    )
  ) {
    return 'experience';
  }
  if (
    /^(projects|key projects|personal projects|academic projects|selected projects|notable projects)$/.test(
      lower
    )
  ) {
    return 'projects';
  }
  if (
    /^(certifications|certificates|licenses|licenses & certifications|certifications & licenses|credentials|training & certifications|awards & certifications)$/.test(
      lower
    )
  ) {
    return 'certifications';
  }
  if (
    /^(languages|references|interests|hobbies|volunteer|volunteering|publications|awards|achievements)$/.test(
      lower
    )
  ) {
    return 'other';
  }
  return null;
}

function splitCvIntoSections(text: string): Record<CvSectionKey, string[]> {
  const sections: Record<CvSectionKey, string[]> = {
    header: [],
    summary: [],
    skills: [],
    education: [],
    experience: [],
    projects: [],
    certifications: [],
    other: [],
  };

  let current: CvSectionKey = 'header';
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const detected = classifySectionHeading(line);
    if (detected) {
      current = detected;
      continue;
    }
    sections[current].push(line);
  }
  return sections;
}

function extractPhoneNumber(text: string): string {
  // Remove date ranges like "2019 - 2023", "01/2020 - 05/2024", "2020–2024" so they are never mistaken for phone numbers
  const withoutDateRanges = text
    .replace(/\b(?:19|20)\d{2}\s*[-–—/to]+\s*(?:(?:19|20)\d{2}|present|current)\b/gi, ' ')
    .replace(/\b\d{1,2}\/\d{2,4}\s*[-–—]+\s*\d{1,2}\/\d{2,4}\b/g, ' ');

  const candidates = withoutDateRanges.matchAll(
    /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,5}\)[\s.-]?|\d{2,5}[\s.-])\d{3,4}[\s.-]?\d{3,5}|\b0\d{9,11}\b|\+\d{9,15}\b/g
  );

  for (const match of candidates) {
    const raw = match[0].trim();
    const digitsOnly = raw.replace(/\D/g, '');
    if (digitsOnly.length < 9 || digitsOnly.length > 15) continue;
    // Reject strings that look like two 4-digit years concatenated (e.g. 20192023)
    if (/^(19|20)\d{2}(19|20)\d{2}$/.test(digitsOnly)) continue;
    return raw;
  }
  return '';
}

function extractFullName(headerLines: string[], allLines: string[]): string {
  const skipPattern =
    /^(curriculum vitae|resume|cv|profile|contact|contact details|personal details|summary|page \d+)$/i;
  const searchPool = headerLines.length > 0 ? headerLines.slice(0, 6) : allLines.slice(0, 6);

  for (const rawLine of searchPool) {
    // Handle lines like "Sarah Ahmed | Registered Nurse" or "Ali Khan - Software Engineer"
    const primarySegment = rawLine.split(/\s*[|•—]\s*/)[0]?.trim() || '';
    if (!primarySegment || skipPattern.test(primarySegment)) continue;
    if (
      primarySegment.includes('@') ||
      /https?:\/\/|linkedin\.com|github\.com/i.test(primarySegment) ||
      /\d{3,}/.test(primarySegment)
    ) {
      continue;
    }

    const cleaned = primarySegment.replace(/^(?:name\s*:\s*)/i, '').trim();
    const words = cleaned.split(/\s+/).filter(Boolean);
    if (
      words.length >= 2 &&
      words.length <= 4 &&
      cleaned.length >= 4 &&
      cleaned.length <= 50 &&
      /^[A-Za-z][A-Za-z .'-]+$/.test(cleaned)
    ) {
      return cleaned;
    }
  }
  return '';
}

function extractLocation(text: string, headerLines: string[]): string {
  const labeled = text.match(
    /(?:location|address|city|based in)\s*:\s*([^\n|•]{2,60})/i
  );
  if (labeled?.[1]) {
    return labeled[1].trim().replace(/[.,;]+$/, '');
  }

  const headerBlob = headerLines.slice(0, 8).join('\n');
  for (const city of KNOWN_CITIES) {
    const cityPattern = new RegExp(
      `\\b${escapeRegExp(city)}(?:\\s*,\\s*[A-Za-z ]{2,25})?\\b`,
      'i'
    );
    const match = headerBlob.match(cityPattern) || text.match(cityPattern);
    if (match?.[0]) {
      return match[0].trim().replace(/[.,;]+$/, '');
    }
  }
  return '';
}

function extractYearsOfExperience(
  text: string,
  experienceEntries: WorkExperienceItemDto[]
): string {
  const numericMatch = text.match(
    /(?:(\d{1,2})\+?\s*(?:years?|yrs?)\s*(?:of\s+)?(?:[\w\s]{0,20}\s+)?experience|experience\s*[:\-–]\s*(\d{1,2})\+?\s*(?:years?|yrs?))/i
  );
  if (numericMatch) {
    return numericMatch[1] || numericMatch[2] || '';
  }

  const wordMatch = text.match(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen)\+?\s+years?\s+(?:of\s+)?(?:[\w\s]{0,20}\s+)?experience/i
  );
  if (wordMatch?.[1]) {
    return WORD_NUMBERS[wordMatch[1].toLowerCase()] || '';
  }

  // Fallback: calculate span from explicit work experience years if present
  const startYears: number[] = [];
  const endYears: number[] = [];
  const currentYear = new Date().getFullYear();
  for (const exp of experienceEntries) {
    const sMatch = exp.startDate.match(/\b(19\d{2}|20\d{2})\b/);
    if (sMatch) startYears.push(Number(sMatch[1]));
    if (exp.isCurrent) {
      endYears.push(currentYear);
    } else {
      const eMatch = exp.endDate.match(/\b(19\d{2}|20\d{2})\b/);
      if (eMatch) endYears.push(Number(eMatch[1]));
    }
  }
  if (startYears.length > 0 && endYears.length > 0) {
    const span = Math.max(...endYears) - Math.min(...startYears);
    if (span >= 1 && span <= 45) {
      return String(span);
    }
  }
  return '';
}

function extractSkills(fullText: string, skillSectionLines: string[]): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  const addSkill = (raw: string) => {
    const cleaned = raw
      .replace(/^[\s•▪◦●‣–—*\-✓✔]+/, '')
      .replace(/[\s.;:]+$/, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (!cleaned || cleaned.length < 2 || cleaned.length > 45) return;
    if (/^\d+$/.test(cleaned)) return;
    if (cleaned.split(/\s+/).length > 5) return;
    // Skip pure category headings without values
    if (
      /^(languages|programming languages|frameworks|libraries|databases|tools|technologies|soft skills|technical skills|clinical skills|other|core)$/i.test(
        cleaned
      )
    ) {
      return;
    }
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  };

  // Strategy 1: Parse dedicated Skills section (bullets, separate lines, categorized lines, commas, pipes, semicolons)
  for (const rawLine of skillSectionLines) {
    const stripped = rawLine.replace(/^[\s•▪◦●‣–—*\-✓✔]+/, '').trim();
    if (!stripped) continue;

    // Strip category prefixes like "Languages: Java, Python, SQL" or "Tools - Docker, Git"
    const categoryPrefixMatch = stripped.match(
      /^[A-Za-z &/]{2,32}\s*[:\-–]\s*(.+)$/
    );
    const contentPart = categoryPrefixMatch ? categoryPrefixMatch[1].trim() : stripped;

    // Split on comma, semicolon, pipe, bullet, or middle dot
    const tokens = contentPart.split(/[,;|•▪◦●·]+/);
    for (const token of tokens) {
      const candidate = token.trim();
      if (!candidate) continue;
      // Handle "and" at the end of a short list item (e.g. "SQL and Docker")
      if (candidate.includes(' and ') && candidate.split(/\s+/).length <= 4) {
        candidate.split(/\s+and\s+/i).forEach(addSkill);
      } else {
        addSkill(candidate);
      }
    }
  }

  // Strategy 2: Also detect inline "Skills: ..." lines anywhere in the document
  const inlineSkillMatches = fullText.matchAll(
    /(?:skills|technologies|tech stack|tools|competencies)\s*:\s*([^\n.]+)/gi
  );
  for (const match of inlineSkillMatches) {
    const items = match[1].split(/[,;|•▪·]+/);
    for (const item of items) {
      if (item.includes(' and ') && item.trim().split(/\s+/).length <= 4) {
        item.split(/\s+and\s+/i).forEach(addSkill);
      } else {
        addSkill(item);
      }
    }
  }

  // Strategy 3: Word-boundary scan across entire CV (catches skills written inside sentences, experience bullets, or projects)
  for (const skill of CROSS_DOMAIN_SKILLS) {
    if (hasWordBoundarySkill(fullText, skill)) {
      addSkill(skill);
    }
  }

  return result.slice(0, 60);
}

const DEGREE_PATTERN =
  /\b(Bachelor(?:'s)?(?:\s+of\s+(?:Science|Arts|Engineering|Technology|Business\s+Administration|Nursing))?(?:\s+in\s+[A-Za-z &]+)?|Master(?:'s)?(?:\s+of\s+(?:Science|Arts|Engineering|Technology|Business\s+Administration|Nursing))?(?:\s+in\s+[A-Za-z &]+)?|Doctor\s+of\s+[A-Za-z &]+|Associate(?:'s)?(?:\s+of\s+[A-Za-z &]+)?|BSN|MSN|B\.?Sc\.?(?:\s+in\s+[A-Za-z &]+)?|M\.?Sc\.?(?:\s+in\s+[A-Za-z &]+)?|B\.?S\.?(?:\s+in\s+[A-Za-z &]+)?|M\.?S\.?(?:\s+in\s+[A-Za-z &]+)?|B\.?E\.?(?:\s+in\s+[A-Za-z &]+)?|B\.?Tech\.?(?:\s+in\s+[A-Za-z &]+)?|M\.?Tech\.?|B\.?A\.?(?:\s+in\s+[A-Za-z &]+)?|M\.?A\.?|BBA|MBA|MBBS|Pharm\.?D\.?|Ph\.?D\.?|Diploma\s+in\s+[A-Za-z &]+)\b/i;

const INSTITUTION_PATTERN =
  /\b([A-Z][A-Za-z0-9 &.,'-]{2,80}(?:University|Institute|College|School|Academy|Polytechnic|Hospital)(?:\s+of\s+[A-Za-z &]+)?)\b/;

function extractEducation(
  fullText: string,
  eduLines: string[]
): EducationItemDto[] {
  const entries: EducationItemDto[] = [];
  const sourceLines = eduLines.length > 0 ? eduLines : fullText.split('\n').map((l) => l.trim()).filter(Boolean);

  for (let i = 0; i < sourceLines.length; i += 1) {
    const line = sourceLines[i];
    const degMatch = line.match(DEGREE_PATTERN);
    if (!degMatch) continue;

    const rawDegree = degMatch[0].trim();
    const inFieldMatch = rawDegree.match(/\bin\s+([A-Za-z &]+)$/i);
    const fieldOfStudy = inFieldMatch?.[1]?.trim() || '';

    // Inspect current line and adjacent lines within Education section for institution and graduation year
    const windowLines = [
      line,
      eduLines.length > 0 ? sourceLines[i + 1] || '' : '',
      eduLines.length > 0 ? sourceLines[i - 1] || '' : '',
    ].join(' | ');

    const instMatch = windowLines.match(INSTITUTION_PATTERN);
    const years = Array.from(windowLines.matchAll(/\b(19\d{2}|20\d{2})\b/g)).map(
      (m) => m[1]
    );
    const graduationYear = years.length > 0 ? years[years.length - 1] : '';

    entries.push({
      id: `cv-edu-${entries.length + 1}`,
      degree: rawDegree,
      institution: instMatch?.[1]?.trim() || '',
      fieldOfStudy,
      graduationYear,
    });

    if (entries.length >= 6) break;
  }

  return entries;
}

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

const PRESENT_TOKEN_REGEX =
  /^(present|current|currently|ongoing|now|till\s*date|to\s*date|today|active|continuing)$/i;

const EXPIRY_CLAUSE_REGEX =
  /(?:[,;|/(\s]+)?\b(?:expires?|exp\.?|expiry|expiration|valid\s+(?:until|through|thru|to)|renewal|renew(?:s|ed)?\s+by)\b.*$/i;

const EXPIRY_ONLY_REGEX =
  /^\s*(?:expires?|exp\.?|expiry|expiration|valid\s+(?:until|through|thru|to)|renewal)\b/i;

function isPlausibleYear(year: number): boolean {
  const maxYear = new Date().getFullYear() + 1;
  return year >= 1950 && year <= maxYear;
}

export function isPresentToken(value: string): boolean {
  return PRESENT_TOKEN_REGEX.test(value.trim());
}

/**
 * Normalizes a CV date string into a canonical value without inventing missing
 * precision:
 * - Full date (day + month + year) -> "YYYY-MM-DD"
 * - Month + year                   -> "YYYY-MM"
 * - Year only                      -> "YYYY"
 * - Missing / Present / Expiry-only -> ""
 */
export function normalizeCvDate(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  let text = raw
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text || /^(n\/a|none|unknown|null|undefined|-+)$/i.test(text)) {
    return '';
  }
  if (isPresentToken(text)) {
    return '';
  }
  if (EXPIRY_ONLY_REGEX.test(text)) {
    return '';
  }

  // Strip trailing expiry/validity clauses so issue dates are never confused with expiry dates
  text = text.replace(EXPIRY_CLAUSE_REGEX, '').trim();

  // Strip common date prefixes and wrapping punctuation
  text = text
    .replace(
      /^(?:issued(?:\s+on)?|date(?:\s+issued)?|awarded(?:\s+on)?|earned(?:\s+on)?|obtained(?:\s+on)?|completed(?:\s+on)?|certified(?:\s+on)?|from|since)\s*[:\-]?\s*/i,
      ''
    )
    .replace(/^[([{\s]+|[)\]}\s.,;]+$/g, '')
    .trim();

  if (!text || isPresentToken(text)) return '';

  // 1. ISO full date: YYYY-MM-DD or YYYY/MM/DD
  const isoFull = text.match(/\b((?:19|20)\d{2})[-/.](0?[1-9]|1[0-2])[-/.](0?[1-9]|[12]\d|3[01])\b/);
  if (isoFull) {
    const year = Number(isoFull[1]);
    if (isPlausibleYear(year)) {
      return `${isoFull[1]}-${isoFull[2].padStart(2, '0')}-${isoFull[3].padStart(2, '0')}`;
    }
  }

  // 2. DD Month YYYY (e.g., "15 Mar 2023" or "15 March, 2023")
  const dmyText = text.match(
    /\b(0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)?\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?,?\s+((?:19|20)\d{2})\b/i
  );
  if (dmyText) {
    const month = MONTH_MAP[dmyText[2].toLowerCase()];
    const year = Number(dmyText[3]);
    if (month && isPlausibleYear(year)) {
      return `${dmyText[3]}-${month}-${dmyText[1].padStart(2, '0')}`;
    }
  }

  // 3. Month DD, YYYY (e.g., "March 15, 2023")
  const mdyText = text.match(
    /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+(0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)?,?\s+((?:19|20)\d{2})\b/i
  );
  if (mdyText) {
    const month = MONTH_MAP[mdyText[1].toLowerCase()];
    const year = Number(mdyText[3]);
    if (month && isPlausibleYear(year)) {
      return `${mdyText[3]}-${month}-${mdyText[2].padStart(2, '0')}`;
    }
  }

  // 4. YYYY-MM or YYYY/MM
  const isoYearMonth = text.match(/\b((?:19|20)\d{2})[-/.](0?[1-9]|1[0-2])\b/);
  if (isoYearMonth) {
    const year = Number(isoYearMonth[1]);
    if (isPlausibleYear(year)) {
      return `${isoYearMonth[1]}-${isoYearMonth[2].padStart(2, '0')}`;
    }
  }

  // 5. MM/YYYY or MM-YYYY or MM.YYYY
  const monthSlashYear = text.match(/\b(0?[1-9]|1[0-2])[-/.]((?:19|20)\d{2})\b/);
  if (monthSlashYear) {
    const year = Number(monthSlashYear[2]);
    if (isPlausibleYear(year)) {
      return `${monthSlashYear[2]}-${monthSlashYear[1].padStart(2, '0')}`;
    }
  }

  // 6. Month YYYY or Mon. YYYY (e.g., "Mar 2023", "January, 2022", "Sept. 2021")
  const monthNameYear = text.match(
    /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?,?\s+((?:19|20)\d{2})\b/i
  );
  if (monthNameYear) {
    const month = MONTH_MAP[monthNameYear[1].toLowerCase()];
    const year = Number(monthNameYear[2]);
    if (month && isPlausibleYear(year)) {
      return `${monthNameYear[2]}-${month}`;
    }
  }

  // 7. YYYY Month (e.g., "2023 Mar")
  const yearMonthName = text.match(
    /\b((?:19|20)\d{2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\b/i
  );
  if (yearMonthName) {
    const month = MONTH_MAP[yearMonthName[2].toLowerCase()];
    const year = Number(yearMonthName[1]);
    if (month && isPlausibleYear(year)) {
      return `${yearMonthName[1]}-${month}`;
    }
  }

  // 8. Year only: YYYY (preserve year without inventing a month or day)
  const yearOnly = text.match(/\b((?:19|20)\d{2})\b/);
  if (yearOnly) {
    const year = Number(yearOnly[1]);
    if (isPlausibleYear(year)) {
      return yearOnly[1];
    }
  }

  return '';
}

const SINGLE_DATE_TOKEN =
  '(?:' +
  '(?:0?[1-9]|[12]\\d|3[01])(?:st|nd|rd|th)?\\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\\.?,?\\s+(?:19|20)\\d{2}' +
  '|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\\.?\\s+(?:0?[1-9]|[12]\\d|3[01])(?:st|nd|rd|th)?,?\\s+(?:19|20)\\d{2}' +
  '|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\\.?,?\\s+(?:19|20)\\d{2}' +
  '|(?:19|20)\\d{2}[-/.](?:0?[1-9]|1[0-2])(?:[-/.](?:0?[1-9]|[12]\\d|3[01]))?' +
  '|(?:0?[1-9]|1[0-2])[-/.](?:19|20)\\d{2}' +
  '|(?:19|20)\\d{2}' +
  ')';

const END_DATE_TOKEN =
  '(?:Present|Current|Currently|Ongoing|Now|Till\\s*Date|To\\s*Date|Today|' +
  SINGLE_DATE_TOKEN +
  ')';

const DATE_RANGE_REGEX = new RegExp(
  `\\b(${SINGLE_DATE_TOKEN})\\s*(?:-|–|—|\\u2212|\\bto\\b|\\buntil\\b|\\bthrough\\b|\\bthru\\b)\\s*(${END_DATE_TOKEN})\\b`,
  'i'
);

export interface ParsedDateRange {
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  matchedText: string;
  index: number;
}

export function parseExperienceDateRange(raw: string): ParsedDateRange | null {
  if (!raw || typeof raw !== 'string') return null;
  const match = raw.match(DATE_RANGE_REGEX);
  if (!match) return null;

  const startDate = normalizeCvDate(match[1]);
  const rawEnd = match[2].trim();
  const isCurrent = isPresentToken(rawEnd);
  const endDate = isCurrent ? '' : normalizeCvDate(rawEnd);

  if (!startDate && !endDate && !isCurrent) return null;

  return {
    startDate,
    endDate,
    isCurrent,
    matchedText: match[0],
    index: match.index ?? 0,
  };
}

/**
 * Normalizes experience startDate, endDate, and isCurrent from either Gemini
 * or local extraction so formats like "Mar 2023", "01/2022", "2021", and
 * "Present"/"Current"/"Ongoing" map cleanly to frontend fields.
 */
export function normalizeExperienceDates(input: {
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
}): { startDate: string; endDate: string; isCurrent: boolean } {
  const rawStart = (input.startDate ?? '').trim();
  const rawEnd = (input.endDate ?? '').trim();

  // Handle cases where a full range ("Jan 2022 - Feb 2023") was placed inside startDate
  if (rawStart && !rawEnd) {
    const rangeInStart = parseExperienceDateRange(rawStart);
    if (rangeInStart) {
      return {
        startDate: rangeInStart.startDate,
        endDate: rangeInStart.endDate,
        isCurrent: Boolean(input.isCurrent) || rangeInStart.isCurrent,
      };
    }
  }

  const isCurrent = Boolean(input.isCurrent) || isPresentToken(rawEnd);
  const startDate = normalizeCvDate(rawStart);
  const endDate = isCurrent ? '' : normalizeCvDate(rawEnd);

  return { startDate, endDate, isCurrent };
}

/**
 * Normalizes a certification entry's name and issueDate, extracting a trailing
 * year/date from the name if issueDate was left blank and stripping expiry dates.
 */
export function normalizeCertificationDates(input: {
  name?: string;
  issuingOrganization?: string;
  issueDate?: string;
}): { name: string; issuingOrganization: string; issueDate: string } {
  let name = (input.name ?? '').trim();
  let issuingOrganization = (input.issuingOrganization ?? '').trim();
  let issueDate = normalizeCvDate(input.issueDate ?? '');

  // If issueDate is missing, check whether the date/year remained inside name or issuingOrganization
  if (!issueDate && name) {
    const withoutExpiry = name.replace(EXPIRY_CLAUSE_REGEX, '').trim();
    const trailingDate = withoutExpiry.match(
      new RegExp(`(?:\\(\\s*(${SINGLE_DATE_TOKEN})\\s*\\)|[,\\-–—|]\\s*(${SINGLE_DATE_TOKEN}))\\s*$`, 'i')
    );
    const extracted = trailingDate?.[1] || trailingDate?.[2] || '';
    if (extracted) {
      issueDate = normalizeCvDate(extracted);
      if (issueDate) {
        name = withoutExpiry
          .slice(0, trailingDate?.index ?? withoutExpiry.length)
          .replace(/[\s,|\-–—]+$/, '')
          .trim();
      }
    }
  }

  if (!issueDate && issuingOrganization) {
    const withoutExpiry = issuingOrganization.replace(EXPIRY_CLAUSE_REGEX, '').trim();
    const trailingDate = withoutExpiry.match(
      new RegExp(`(?:\\(\\s*(${SINGLE_DATE_TOKEN})\\s*\\)|[,\\-–—|]\\s*(${SINGLE_DATE_TOKEN})|^(${SINGLE_DATE_TOKEN})$)`, 'i')
    );
    const extracted = trailingDate?.[1] || trailingDate?.[2] || trailingDate?.[3] || '';
    if (extracted) {
      issueDate = normalizeCvDate(extracted);
      if (issueDate) {
        issuingOrganization = withoutExpiry
          .replace(trailingDate?.[0] ?? '', '')
          .replace(/[\s,|\-–—]+$/, '')
          .trim();
      }
    }
  }

  return { name, issuingOrganization, issueDate };
}

const TABLE_HEADER_LINE_REGEX =
  /^(?:role|position|job\s+title|title|company|organization|employer|dates?|duration|period|timeline|responsibilities|description|certification|certificate|credential|issuer|issuing\s+organization|issue\s+date|year|status)(?:\s*[|,/]\s*(?:role|position|job\s+title|title|company|organization|employer|dates?|duration|period|timeline|responsibilities|description|certification|certificate|credential|issuer|issuing\s+organization|issue\s+date|year|status))*$/i;

function splitRoleAndOrganization(text: string): {
  jobTitle: string;
  organization: string;
} {
  const cleaned = text
    .replace(/^[\s•▪◦●‣*\-–—|,:]+/, '')
    .replace(/[\s|,\-–—(:]+$/, '')
    .trim();
  if (!cleaned) return { jobTitle: '', organization: '' };

  const splitAt = cleaned.split(/\s+(?:at|@)\s+|\s*[|—–]\s*|\s+-\s+|\s{3,}/i);
  if (splitAt.length >= 2) {
    return {
      jobTitle: splitAt[0]?.trim() || '',
      organization: splitAt[1]?.trim() || '',
    };
  }
  return { jobTitle: cleaned, organization: '' };
}

function extractExperience(
  fullText: string,
  expLines: string[]
): WorkExperienceItemDto[] {
  if (expLines.length === 0) {
    return [];
  }

  const entries: WorkExperienceItemDto[] = [];
  let current: WorkExperienceItemDto | null = null;

  const pushCurrent = () => {
    if (!current) return;
    current.responsibilities = current.responsibilities.trim().slice(0, 1500);
    if (
      current.jobTitle ||
      current.organization ||
      current.startDate ||
      current.responsibilities
    ) {
      entries.push(current);
    }
    current = null;
  };

  for (const rawLine of expLines) {
    const line = rawLine.trim();
    if (!line || TABLE_HEADER_LINE_REGEX.test(line)) continue;

    const isBullet = /^[•▪◦●‣*\-–—✓✔]\s+/.test(line);
    const cleanedLine = line.replace(/^[•▪◦●‣*\-–—✓✔]\s+/, '').trim();
    const parsedRange = parseExperienceDateRange(cleanedLine);

    // Avoid treating a long prose bullet that happens to mention a year range as a new job header
    const treatAsDateHeader =
      Boolean(parsedRange) && (!isBullet || cleanedLine.length <= 120);

    if (parsedRange && treatAsDateHeader) {
      const beforeDate = cleanedLine
        .slice(0, parsedRange.index)
        .replace(/[\s|•\-–—,(]+$/, '')
        .trim();
      const afterDate = cleanedLine
        .slice(parsedRange.index + parsedRange.matchedText.length)
        .replace(/^[\s|•\-–—,)]+/, '')
        .trim();

      // If previous entry has title/org but no startDate and no responsibilities yet, attach this date line to it
      if (
        current &&
        !current.startDate &&
        !current.responsibilities &&
        (current.jobTitle || current.organization) &&
        !beforeDate &&
        !afterDate
      ) {
        current.startDate = parsedRange.startDate;
        current.endDate = parsedRange.endDate;
        current.isCurrent = parsedRange.isCurrent;
        continue;
      }

      // Also attach when date line only carries organization remainder (e.g. "TechNova | Mar 2023 - Present" after "Frontend Dev")
      if (
        current &&
        !current.startDate &&
        !current.responsibilities &&
        current.jobTitle &&
        !current.organization &&
        ((beforeDate && !afterDate) || (!beforeDate && afterDate))
      ) {
        const remainder = beforeDate || afterDate;
        if (remainder.length <= 80 && !/[|—–]/.test(remainder)) {
          current.organization = remainder;
          current.startDate = parsedRange.startDate;
          current.endDate = parsedRange.endDate;
          current.isCurrent = parsedRange.isCurrent;
          continue;
        }
      }

      pushCurrent();

      let jobTitle = '';
      let organization = '';
      if (beforeDate && afterDate) {
        const left = splitRoleAndOrganization(beforeDate);
        jobTitle = left.jobTitle;
        organization = left.organization || afterDate;
      } else if (beforeDate) {
        const left = splitRoleAndOrganization(beforeDate);
        jobTitle = left.jobTitle;
        organization = left.organization;
      } else if (afterDate) {
        // Two-column / table CV: date column on the left, role/org on the right
        const right = splitRoleAndOrganization(afterDate);
        jobTitle = right.jobTitle;
        organization = right.organization;
      }

      current = {
        id: `cv-exp-${entries.length + 1}`,
        jobTitle,
        organization,
        startDate: parsedRange.startDate,
        endDate: parsedRange.endDate,
        isCurrent: parsedRange.isCurrent,
        responsibilities: '',
      };
      continue;
    }

    if (!isBullet && !current) {
      const split = splitRoleAndOrganization(line);
      current = {
        id: `cv-exp-${entries.length + 1}`,
        jobTitle: split.jobTitle,
        organization: split.organization,
        startDate: '',
        endDate: '',
        isCurrent: false,
        responsibilities: '',
      };
      continue;
    }

    if (
      !isBullet &&
      current &&
      current.jobTitle &&
      (current.startDate || current.responsibilities) &&
      line.length <= 120 &&
      /\s*[|—–]\s*|\s+(?:at|@)\s+/i.test(line)
    ) {
      pushCurrent();
      const pipeCols = line.split(/\s*\|\s*/).map((s) => s.trim()).filter(Boolean);
      if (pipeCols.length >= 3) {
        current = {
          id: `cv-exp-${entries.length + 1}`,
          jobTitle: pipeCols[0],
          organization: pipeCols[1],
          startDate: '',
          endDate: '',
          isCurrent: false,
          responsibilities: pipeCols.slice(2).join(' — '),
        };
      } else {
        const split = splitRoleAndOrganization(line);
        current = {
          id: `cv-exp-${entries.length + 1}`,
          jobTitle: split.jobTitle,
          organization: split.organization,
          startDate: '',
          endDate: '',
          isCurrent: false,
          responsibilities: '',
        };
      }
      continue;
    }

    if (current) {
      if (!isBullet && !current.jobTitle && line.length <= 90) {
        const split = splitRoleAndOrganization(line);
        current.jobTitle = split.jobTitle || line;
        if (split.organization && !current.organization) {
          current.organization = split.organization;
        }
      } else if (
        !isBullet &&
        !current.organization &&
        !current.responsibilities &&
        line.length <= 90
      ) {
        current.organization = line;
      } else {
        const bulletText = line.replace(/^[•▪◦●‣*\-–—✓✔]\s*/, '').trim();
        current.responsibilities = current.responsibilities
          ? `${current.responsibilities}\n• ${bulletText}`
          : `• ${bulletText}`;
      }
    }
  }

  pushCurrent();

  if (entries.length === 0 && fullText.trim().length >= 25) {
    return [];
  }
  return entries.slice(0, 10);
}

const STANDALONE_DATE_LINE_REGEX = new RegExp(
  `^(?:(?:issued|date|awarded|earned|completed|year)\\s*[:\\-]?\\s*)?\\(?\\s*${SINGLE_DATE_TOKEN}\\s*\\)?(?:\\s*${EXPIRY_CLAUSE_REGEX.source})?$`,
  'i'
);

const ISSUER_HINT_REGEX =
  /\b(amazon|aws|meta|google|microsoft|coursera|udemy|edx|ibm|oracle|cisco|comptia|pmi|red hat|salesforce|hubspot|scrum|institute|university|academy|association|council|board|foundation|inc\.?|llc|ltd\.?|services|labs)\b/i;

function extractCertDateFromLine(line: string): {
  issueDate: string;
  cleanedLine: string;
} {
  // Remove any expiry clause first so expiry dates are never extracted as issueDate
  const withoutExpiry = line.replace(EXPIRY_CLAUSE_REGEX, '').trim();
  if (!withoutExpiry || EXPIRY_ONLY_REGEX.test(line)) {
    return { issueDate: '', cleanedLine: withoutExpiry };
  }

  // Prefer explicit labeled issue date if present
  const labeledMatch = withoutExpiry.match(
    new RegExp(
      `\\b(?:issued(?:\\s+on)?|date|awarded|earned|obtained|completed)\\s*[:\\-]?\\s*(${SINGLE_DATE_TOKEN})\\b`,
      'i'
    )
  );
  if (labeledMatch?.[1]) {
    const issueDate = normalizeCvDate(labeledMatch[1]);
    const cleanedLine = withoutExpiry
      .replace(labeledMatch[0], '')
      .replace(/[\s,|\-–—()]+$/, '')
      .replace(/\(\s*\)/g, '')
      .trim();
    return { issueDate, cleanedLine };
  }

  // Otherwise extract date token from the line (month+year, full date, or year-only)
  const dateMatch = withoutExpiry.match(
    new RegExp(`\\(?\\b(${SINGLE_DATE_TOKEN})\\b\\)?`, 'i')
  );
  if (dateMatch?.[1]) {
    const issueDate = normalizeCvDate(dateMatch[1]);
    const cleanedLine = withoutExpiry
      .replace(dateMatch[0], '')
      .replace(/\(\s*\)/g, '')
      .replace(/[\s,|\-–—]+$/, '')
      .replace(/^[\s,|\-–—]+/, '')
      .trim();
    return { issueDate, cleanedLine };
  }

  return { issueDate: '', cleanedLine: withoutExpiry };
}

function extractCertifications(
  fullText: string,
  certLines: string[]
): CertificationItemDto[] {
  const results: CertificationItemDto[] = [];
  const seen = new Set<string>();

  const addCert = (name: string, issuingOrganization = '', issueDate = '') => {
    const normalized = normalizeCertificationDates({
      name: name
        .replace(/^[\s•▪◦●‣*\-–—✓✔]+/, '')
        .replace(/[\s.;|]+$/, '')
        .trim(),
      issuingOrganization,
      issueDate,
    });
    const cleaned = normalized.name;
    if (!cleaned || cleaned.length < 2 || cleaned.length > 150) return;
    if (TABLE_HEADER_LINE_REGEX.test(cleaned)) return;
    if (EXPIRY_ONLY_REGEX.test(cleaned)) return;
    const key = cleaned.toLowerCase();
    for (const existing of seen) {
      if (existing === key || existing.includes(key) || key.includes(existing)) {
        return;
      }
    }
    seen.add(key);
    results.push({
      id: `cv-cert-${results.length + 1}`,
      name: cleaned,
      issuingOrganization: normalized.issuingOrganization,
      issueDate: normalized.issueDate,
    });
  };

  for (let i = 0; i < certLines.length; i += 1) {
    const cleaned = certLines[i].replace(/^[\s•▪◦●‣*\-–—✓✔]+/, '').trim();
    if (!cleaned || TABLE_HEADER_LINE_REGEX.test(cleaned)) continue;
    if (EXPIRY_ONLY_REGEX.test(cleaned)) continue;

    // Table / multi-line layout: standalone date line belongs to the preceding certification
    if (STANDALONE_DATE_LINE_REGEX.test(cleaned)) {
      const parsedDate = normalizeCvDate(cleaned);
      if (parsedDate && results.length > 0 && !results[results.length - 1].issueDate) {
        results[results.length - 1].issueDate = parsedDate;
      }
      continue;
    }

    // Table / multi-line layout: standalone issuer cell immediately before a date cell
    const nextLine = certLines[i + 1]?.replace(/^[\s•▪◦●‣*\-–—✓✔]+/, '').trim() ?? '';
    const lastCert = results[results.length - 1];
    if (
      lastCert &&
      !lastCert.issuingOrganization &&
      !lastCert.issueDate &&
      cleaned.length <= 70 &&
      !extractCertDateFromLine(cleaned).issueDate &&
      (STANDALONE_DATE_LINE_REGEX.test(nextLine) ||
        (ISSUER_HINT_REGEX.test(cleaned) && !/(certified|certificate|practitioner|developer|architect|associate|professional|specialist|license)/i.test(cleaned)))
    ) {
      lastCert.issuingOrganization = cleaned;
      continue;
    }

    const { issueDate, cleanedLine } = extractCertDateFromLine(cleaned);
    if (!cleanedLine) {
      if (issueDate && lastCert && !lastCert.issueDate) {
        lastCert.issueDate = issueDate;
      }
      continue;
    }

    const parts = cleanedLine.split(/\s*(?:\||—|–|\s+-\s+|\s+by\s+|\s{3,})\s*/i);
    addCert(parts[0] || cleanedLine, parts[1] || '', issueDate);
  }

  // Also detect well-known explicit certifications if mentioned outside a Certifications heading
  const explicitCertPatterns = [
    /\b(Basic Life Support|BLS)\b/i,
    /\b(Advanced Cardiac Life Support|ACLS)\b/i,
    /\b(Pediatric Advanced Life Support|PALS)\b/i,
    /\b(Registered Nurse License|PNC License|NCLEX-RN)\b/i,
    /\b(AWS Certified [A-Za-z ]{3,40})\b/i,
    /\b(AWS Cloud Practitioner)\b/i,
    /\b(Microsoft Certified [A-Za-z0-9 ]{3,40})\b/i,
    /\b(Google Cloud Certified [A-Za-z ]{3,40})\b/i,
    /\b(CompTIA (?:A\+|Network\+|Security\+))\b/i,
    /\b(Cisco CCNA|CCNP)\b/i,
    /\b(Project Management Professional|PMP)\b/i,
  ];
  for (const pattern of explicitCertPatterns) {
    const match = fullText.match(pattern);
    if (match?.[1]) {
      // Check if an issue date sits on the same line right next to the matched certification
      const startIdx = match.index ?? 0;
      const lineStart = fullText.lastIndexOf('\n', startIdx) + 1;
      const lineEndIdx = fullText.indexOf('\n', startIdx);
      const lineText = fullText.slice(lineStart, lineEndIdx === -1 ? undefined : lineEndIdx);
      const { issueDate } = extractCertDateFromLine(lineText);
      addCert(match[1], '', issueDate);
    }
  }

  return results.slice(0, 15);
}

function extractProfessionalTitle(
  headerLines: string[],
  fullName: string,
  experience: WorkExperienceItemDto[]
): string {
  for (const line of headerLines.slice(0, 5)) {
    // Check "Name | Professional Title"
    const pipeParts = line.split(/\s*[|•—]\s*/);
    if (
      pipeParts.length >= 2 &&
      fullName &&
      pipeParts[0].trim().toLowerCase() === fullName.toLowerCase()
    ) {
      const candidate = pipeParts[1].trim();
      if (
        candidate.length >= 3 &&
        candidate.length <= 80 &&
        !candidate.includes('@') &&
        !/\d{4,}/.test(candidate)
      ) {
        return candidate;
      }
    }

    const trimmed = line.trim();
    if (!trimmed || (fullName && trimmed.toLowerCase() === fullName.toLowerCase())) {
      continue;
    }
    if (
      trimmed.includes('@') ||
      /https?:\/\/|linkedin\.com|github\.com/i.test(trimmed) ||
      /\d{4,}/.test(trimmed) ||
      /^(curriculum vitae|resume|cv)$/i.test(trimmed)
    ) {
      continue;
    }
    if (
      trimmed.length >= 4 &&
      trimmed.length <= 75 &&
      /(engineer|developer|nurse|doctor|analyst|manager|designer|architect|specialist|consultant|scientist|teacher|lecturer|accountant|coordinator|officer|technician|pharmacist|therapist|intern|director|lead|administrator)/i.test(
        trimmed
      )
    ) {
      return trimmed;
    }
  }

  return experience[0]?.jobTitle || '';
}

/**
 * Format-agnostic local TypeScript CV extractor (zero external cost).
 * Used as the reliable offline / free-tier fallback when Gemini is unconfigured,
 * disabled, rate-limited, or unavailable. Strictly follows SRS FR-10 / BR-3
 * by marking unextracted fields as missing instead of guessing.
 */
export function buildStructuredHeuristicExtraction(
  extractedText: string,
  profile: JobSeekerProfileDto,
  ocrWarning?: string
): {
  extractedData: ExtractedCvReviewDto;
  uncertainFields: Record<string, string>;
} {
  const normalizedText = cleanDocumentText(extractedText);
  const uncertainFields: Record<string, string> = {};

  const sections = splitCvIntoSections(normalizedText);
  const allLines = normalizedText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = normalizedText.match(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/
  );
  const extractedPhone = extractPhoneNumber(normalizedText);
  const extractedName = extractFullName(sections.header, allLines);
  const extractedLocation = extractLocation(normalizedText, sections.header);
  const educationList = extractEducation(normalizedText, sections.education);
  const experienceList = extractExperience(normalizedText, sections.experience);
  const extractedTitle = extractProfessionalTitle(
    sections.header,
    extractedName,
    experienceList
  );
  const extractedYears = extractYearsOfExperience(
    normalizedText,
    experienceList
  );
  const matchedSkills = extractSkills(normalizedText, sections.skills);
  const certificationsList = extractCertifications(
    normalizedText,
    sections.certifications
  );

  if (!extractedName) {
    uncertainFields['personal.fullName'] =
      'Full name could not be extracted from the CV — marked as missing.';
  }
  if (!extractedTitle && !profile.professional.currentJobTitle) {
    uncertainFields['personal.professionalTitle'] =
      'Professional title could not be extracted from the CV — please enter or verify.';
  }
  if (!emailMatch?.[0] && !profile.personal.email) {
    uncertainFields['personal.email'] =
      'Email address could not be detected in the CV — marked as missing.';
  }
  if (!extractedPhone) {
    uncertainFields['personal.phone'] =
      'Phone number could not be detected in the CV — marked as missing.';
  }
  if (!extractedLocation && !profile.personal.location) {
    uncertainFields['personal.location'] =
      'Location could not be extracted cleanly — marked as missing.';
  }
  if (!extractedYears) {
    uncertainFields['personal.yearsOfExperience'] =
      'Years of experience could not be extracted — marked as missing.';
  }
  if (matchedSkills.length === 0) {
    uncertainFields.skills =
      ocrWarning ||
      'No skills were automatically detected in the uploaded text — please add your skills manually.';
  }
  if (educationList.length === 0) {
    uncertainFields.education =
      'No academic degrees could be extracted from the CV — marked as missing.';
  } else {
    educationList.forEach((edu, idx) => {
      if (!edu.institution) {
        uncertainFields[`education.${idx}.institution`] =
          'Institution name was not extracted — please verify or enter manually.';
      }
      if (!edu.graduationYear) {
        uncertainFields[`education.${idx}.graduationYear`] =
          'Graduation year was not extracted — please enter manually.';
      }
    });
  }

  if (experienceList.length === 0) {
    uncertainFields.experience =
      ocrWarning ||
      (normalizedText.length < 25
        ? 'Document text could not be parsed cleanly (e.g., low-contrast scan) — please enter experience manually.'
        : 'Work experience entries could not be separated cleanly — please add or verify manually.');
  } else {
    experienceList.forEach((exp, idx) => {
      if (!exp.jobTitle) {
        uncertainFields[`experience.${idx}.jobTitle`] =
          'Job title was not separated cleanly — please verify.';
      }
      if (!exp.organization) {
        uncertainFields[`experience.${idx}.organization`] =
          'Organization name was not separated cleanly — please verify.';
      }
      if (!exp.startDate) {
        uncertainFields[`experience.${idx}.startDate`] =
          'Start date could not be extracted — please enter manually.';
      }
      if (!exp.isCurrent && !exp.endDate) {
        uncertainFields[`experience.${idx}.endDate`] =
          'End date could not be extracted — please enter manually or mark as current.';
      }
    });
  }

  certificationsList.forEach((cert, idx) => {
    if (!cert.issueDate) {
      uncertainFields[`certifications.${idx}.issueDate`] =
        'Issue date was not found in the CV — please enter the year or date.';
    }
  });

  return {
    extractedData: {
      personal: {
        fullName: extractedName || profile.personal.fullName || '',
        professionalTitle:
          extractedTitle || profile.professional.currentJobTitle || '',
        email: emailMatch?.[0] || profile.personal.email || '',
        phone: extractedPhone || profile.personal.phone || '',
        location: extractedLocation || profile.personal.location || '',
        yearsOfExperience:
          extractedYears || profile.professional.yearsOfExperience || '',
      },
      education:
        educationList.length > 0 ? educationList : profile.education,
      experience:
        experienceList.length > 0 ? experienceList : profile.experience,
      skills: matchedSkills.map((name) => ({ name, origin: 'extracted' })),
      certifications:
        certificationsList.length > 0
          ? certificationsList
          : profile.certifications,
    },
    uncertainFields,
  };
}
