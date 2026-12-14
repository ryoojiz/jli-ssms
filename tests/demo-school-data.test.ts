import assert from "node:assert/strict";
import { test } from "node:test";

import { createDemoSchoolDataset } from "../src/lib/demo-school-data";

test("demo school dataset covers six grades with 100 visibly synthetic students", () => {
  const data = createDemoSchoolDataset(0, "Manggarai");

  assert.equal(data.students.length, 100);
  assert.equal(data.teachers.length, 12);
  assert.equal(data.classes.length, 12);
  assert.ok(data.students.every((student) => student.name.includes("(Simulasi)")));
  assert.deepEqual(
    data.classes.reduce<Record<number, number>>((counts, kelas) => {
      counts[kelas.grade] = (counts[kelas.grade] ?? 0) + 1;
      return counts;
    }, {}),
    { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 },
  );
  assert.deepEqual(new Set(data.students.map((student) => student.class_id)).size, 12);
});

test("demo school dataset includes daily attendance, teacher access, and monthly trends", () => {
  const data = createDemoSchoolDataset(0, "Manggarai");

  assert.equal(data.attendance.length, 3_000);
  assert.equal(data.teacherEvents.length, 360);
  assert.equal(data.trends.length, 6);
  assert.ok(data.students.every((student) => student.address.includes("Manggarai")));
  assert.ok(data.teacherEvents.every((event) => event.method_name === "Data simulasi"));
  assert.deepEqual(
    data.trends.map((trend) => trend.budget_absorption),
    [15, 28, 44, 59, 73, 88],
  );
});
