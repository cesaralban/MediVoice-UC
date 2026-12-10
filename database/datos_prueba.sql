
USE medivoice_db;

-- pacientes ficticios

INSERT INTO pacientes
(documento, nombres, apellidos, telefono)
VALUES
('1001', 'Daniel', 'Perez', '7001'),
('1002', 'Maria', 'Lopez', '7002'),
('1003', 'Carlos', 'Garcia', '7003'),
('1004', 'Laura', 'Martinez', '7004'),
('1005', 'Andres', 'Rodriguez', '7005');

-- especialidades medicas

INSERT INTO especialidades
(nombre, descripcion)
VALUES
('Medicina general', 'Consultas generales'),
('Odontologia', 'Salud oral'),
('Psicologia', 'Salud mental'),
('Pediatria', 'Atencion infantil'),
('Cardiologia', 'Salud cardiovascular');

-- medicos ficticios

INSERT INTO medicos
(id_especialidad, nombre, apellido)
VALUES
(1, 'Juan', 'Ramirez'),
(2, 'Ana', 'Torres'),
(3, 'Luis', 'Gomez'),
(4, 'Sofia', 'Castro'),
(5, 'Pedro', 'Morales');

-- citas de prueba

INSERT INTO citas
(id_paciente, id_medico, fecha, hora, estado)
VALUES
(1, 1, CURDATE() + INTERVAL 1 DAY, '08:00:00', 'pendiente'),
(2, 2, CURDATE() + INTERVAL 1 DAY, '09:30:00', 'pendiente'),
(3, 3, CURDATE() + INTERVAL 2 DAY, '10:00:00', 'confirmada'),
(4, 4, CURDATE() + INTERVAL 2 DAY, '14:00:00', 'pendiente'),
(5, 5, CURDATE() + INTERVAL 3 DAY, '15:00:00', 'pendiente');
