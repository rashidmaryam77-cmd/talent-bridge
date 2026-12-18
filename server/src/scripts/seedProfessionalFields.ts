import { prisma } from '../config/prisma.js';

const professionalFields = [
  {
    name: 'Healthcare & Nursing',
    description: 'Nursing practice and patient care across clinical settings.',
  },
  {
    name: 'Medicine & Surgery',
    description: 'Medical practice, diagnosis, and surgical care.',
  },
  {
    name: 'Allied Health & Rehabilitation',
    description: 'Allied health services, therapy, and rehabilitation.',
  },
  {
    name: 'Medical Laboratory & Diagnostics',
    description: 'Clinical laboratory science and diagnostic services.',
  },
  {
    name: 'Pharmacy & Pharmaceutical Sciences',
    description: 'Pharmacy practice and pharmaceutical sciences.',
  },
  {
    name: 'Radiology & Medical Imaging',
    description: 'Diagnostic imaging and radiologic technology.',
  },
  {
    name: 'Mental Health & Counseling',
    description: 'Mental health, psychology, and counseling services.',
  },
  {
    name: 'Public Health',
    description: 'Population health, epidemiology, and health promotion.',
  },
  {
    name: 'Healthcare Administration',
    description: 'Healthcare operations, administration, and management.',
  },
  {
    name: 'Dentistry & Oral Health',
    description: 'Dental practice and oral health services.',
  },
  {
    name: 'Software Engineering & IT',
    description: 'Software development, systems engineering, and information technology.',
  },
  {
    name: 'Data Science & AI',
    description: 'Data analytics, machine learning, and artificial intelligence.',
  },
  {
    name: 'Cybersecurity & Cloud',
    description: 'Information security, cloud architecture, and infrastructure operations.',
  },
  {
    name: 'Engineering (Civil, Mechanical & Electrical)',
    description: 'Civil, mechanical, electrical, and industrial engineering disciplines.',
  },
  {
    name: 'Finance, Accounting & Banking',
    description: 'Financial services, accounting, auditing, and banking operations.',
  },
  {
    name: 'Business, Management & Consulting',
    description: 'Business strategy, management, and advisory consulting.',
  },
  {
    name: 'Marketing, Sales & Communications',
    description: 'Marketing, brand strategy, sales, and corporate communications.',
  },
  {
    name: 'Design, Creative & Media',
    description: 'Product design, visual arts, creative direction, and digital media.',
  },
  {
    name: 'Education & Academic Research',
    description: 'Teaching, academic administration, and scholarly research.',
  },
  {
    name: 'Human Resources & Operations',
    description: 'Talent management, human resources, and organizational operations.',
  },
  {
    name: 'Legal & Public Policy',
    description: 'Legal practice, regulatory compliance, and public policy.',
  },
  {
    name: 'Other',
    description: 'Other professional fields and interdisciplinary roles.',
  },
];

async function seedProfessionalFields(): Promise<void> {
  for (const field of professionalFields) {
    await prisma.professional_fields.upsert({
      where: { field_name: field.name },
      create: {
        field_name: field.name,
        description: field.description,
      },
      // Keep an existing field's description, status, and related records intact.
      update: {},
    });
  }

  console.info(`Ensured ${professionalFields.length} professional fields exist.`);
}

seedProfessionalFields()
  .catch((error: unknown) => {
    console.error('Failed to seed professional fields.', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
