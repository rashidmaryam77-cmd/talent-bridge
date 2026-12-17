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
