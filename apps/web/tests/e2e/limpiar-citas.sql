-- Borra las citas que dejan las corridas E2E (pacientes "QA Paciente …") para liberar las franjas de la agenda demo.
DELETE FROM "Cita" WHERE "pacienteId" IN (SELECT id FROM "PacienteTenant" WHERE nombre ILIKE 'QA Paciente%');
-- Solicitudes de demo de las pruebas E2E (44-demo).
DELETE FROM "SolicitudDemo" WHERE correo LIKE '%@e2e-demo.ejemplo.invalid';
