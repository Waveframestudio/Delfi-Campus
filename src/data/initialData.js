function offsetDate(daysFromToday) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export const TEACHER_PROFILE = {
  name: 'Delfina',
  initials: 'DC',
  headline: 'Profesora de Inglés certificada (TEFL)',
  bio: 'Clases dinámicas y 100% enfocadas en que hables con confianza desde la primera sesión. Enfoque práctico para viajes, trabajo y exámenes.',
  experience: '+6 años de experiencia',
  platformNote: 'Clases en vivo por Google Meet o Zoom',
};

export const INITIAL_CLASSES = [
  {
    id: 'cls-conv',
    title: 'Club de Conversación',
    level: 'B1 - B2',
    category: 'Conversación',
    duration: 50,
    price: 15,
    modality: '1:1 Online',
    capacity: 1,
    platform: 'Google Meet',
    defaultLink: 'https://meet.google.com/abc-defg-hij',
    description:
      'Practica fluidez, pronunciación y vocabulario real con temas actuales y feedback personalizado al final de cada clase.',
  },
  {
    id: 'cls-general',
    title: 'Inglés General desde Cero',
    level: 'A1 - A2',
    category: 'General',
    duration: 60,
    price: 18,
    modality: '1:1 Online',
    capacity: 1,
    platform: 'Zoom',
    defaultLink: 'https://zoom.us/j/98765432100',
    description:
      'Bases sólidas de gramática, comprensión auditiva y conversación cotidiana. Ideal si estás empezando o retomando.',
  },
  {
    id: 'cls-business',
    title: 'Business English & Entrevistas',
    level: 'B2 - C1',
    category: 'Business',
    duration: 60,
    price: 24,
    modality: '1:1 Online',
    capacity: 1,
    platform: 'Google Meet',
    defaultLink: 'https://meet.google.com/biz-work-eng',
    description:
      'Preparación para entrevistas laborales, presentaciones, reuniones internacionales y redacción profesional.',
  },
  {
    id: 'cls-group',
    title: 'Speaking Grupal (Máx. 4)',
    level: 'A2 - B1',
    category: 'Conversación',
    duration: 60,
    price: 10,
    modality: 'Grupal Online',
    capacity: 4,
    platform: 'Zoom',
    defaultLink: 'https://zoom.us/j/12345678901',
    description:
      'Sesiones grupales reducidas para soltarse hablando en un ambiente relajado, con dinámicas y juegos de rol.',
  },
];

export const INITIAL_SLOTS = [
  { id: 'slot-1', date: offsetDate(1), time: '10:00', available: true },
  { id: 'slot-2', date: offsetDate(1), time: '16:00', available: true },
  { id: 'slot-3', date: offsetDate(2), time: '11:00', available: true },
  { id: 'slot-4', date: offsetDate(2), time: '18:30', available: true },
  { id: 'slot-5', date: offsetDate(4), time: '09:30', available: true },
  { id: 'slot-6', date: offsetDate(4), time: '17:00', available: false },
];

export const INITIAL_BOOKINGS = [
  {
    id: 'bk-101',
    classId: 'cls-conv',
    classTitle: 'Club de Conversación',
    level: 'B1 - B2',
    price: 15,
    duration: 50,
    studentName: 'Lucía Morales',
    studentEmail: 'lucia@ejemplo.com',
    date: offsetDate(4),
    time: '17:00',
    slotId: 'slot-6',
    platform: 'Google Meet',
    meetingLink: 'https://meet.google.com/abc-defg-hij',
    status: 'Confirmada',
    notes: 'Quiero practicar vocabulario para un viaje a Londres.',
  },
];
