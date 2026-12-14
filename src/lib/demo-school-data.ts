const PERIODE = [
  { label: "Apr", year: 2026, month: 3 },
  { label: "Mei", year: 2026, month: 4 },
  { label: "Jun", year: 2026, month: 5 },
  { label: "Jul", year: 2026, month: 6 },
  { label: "Ags", year: 2026, month: 7 },
  { label: "Sep", year: 2026, month: 8 },
] as const;

const SERAPAN = [15, 28, 44, 59, 73, 88] as const;
const STATUS_GURU = ["PNS", "PPPK", "Honorer"] as const;

export function createDemoSchoolDataset(schoolIndex: number, schoolName: string) {
  const classes = Array.from({ length: 12 }, (_, index) => {
    const grade = Math.floor(index / 2) + 1;
    const parallel = index % 2 === 0 ? "A" : "B";
    return {
      id: `SIM-G${grade}-${parallel}`,
      name: `${grade}${parallel} (Simulasi)`,
      grade,
      group_name: parallel,
      room: `Simulasi-${grade}${parallel}`,
      capacity: 30,
      homeroom_teacher_id: `SIM-T${String(index + 1).padStart(2, "0")}`,
    };
  });
  const teachers = classes.map((kelas, index) => ({
    id: kelas.homeroom_teacher_id,
    name: `Guru Simulasi ${index + 1}`,
    employment_status: STATUS_GURU[index % STATUS_GURU.length]!,
    homeroom_class: kelas.id,
  }));
  const students = Array.from({ length: 100 }, (_, index) => {
    const grade = Math.floor((index * 6) / 100) + 1;
    const parallel = index % 2 === 0 ? "A" : "B";
    return {
      id: `SIM-S${String(index + 1).padStart(3, "0")}`,
      nisn: `999${String(schoolIndex + 1).padStart(2, "0")}${String(index + 1).padStart(5, "0")}`,
      name: `Murid ${index + 1} (Simulasi)`,
      sex: index % 2 === 0 ? "P" : "L",
      class_id: `SIM-G${grade}-${parallel}`,
      address: `Alamat simulasi di sekitar ${schoolName}`,
    };
  });
  const schoolDays = PERIODE.flatMap(({ year, month }) => {
    const days: string[] = [];
    for (let day = 1; days.length < 5; day += 1) {
      const date = new Date(Date.UTC(year, month, day));
      if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6)
        days.push(date.toISOString().slice(0, 10));
    }
    return days;
  });
  const attendance = schoolDays.flatMap((date, dayIndex) =>
    students.map((student, studentIndex) => ({
      student_id: student.id,
      attendance_date: date,
      class_id: student.class_id,
      status: (studentIndex + dayIndex + schoolIndex) % 100 === 0 ? "Sakit" : "Hadir",
    })),
  );
  const teacherEvents = schoolDays.flatMap((date, dayIndex) =>
    teachers.map((teacher, teacherIndex) => ({
      row_key: `${teacher.id}-${date}`,
      event_date: date,
      event_time: `07:${String(teacherIndex % 30).padStart(2, "0")}:00`,
      person_name: teacher.name,
      role_name: "Guru",
      access_point: "Gerbang utama (simulasi)",
      direction_name: "Masuk",
      method_name: "Data simulasi",
    })),
  );
  const trends = PERIODE.map(({ label }, index) => ({
    period_key: label,
    attendance: 99,
    grade_average: 80 + index,
    budget_absorption: SERAPAN[index]!,
  }));

  return { classes, teachers, students, attendance, teacherEvents, trends };
}
