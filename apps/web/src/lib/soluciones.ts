// Contenido público (landing, páginas /software/* y llms.txt). Solo funciones que existen; nada de cifras, clientes ni certificaciones.
export type Pregunta = readonly [pregunta: string, respuesta: string];
export type Solucion = {
  slug: string; nombre: string; titulo: string; descripcion: string; h1: string;
  /** Respuesta directa a «qué es»: es lo que citan buscadores y asistentes. */
  resumen: string;
  captura: { id: string; alt: string }; funciones: readonly (readonly [string, string])[]; pasos: readonly (readonly [string, string])[]; preguntas: readonly Pregunta[];
};

export const DEFINICION = "Mesial Hub es un software en la nube para centros de radiología oral, clínicas odontológicas, odontólogos particulares y laboratorios dentales en Colombia. Reúne órdenes, agenda, visor DICOM, informes, historia clínica, facturación electrónica y RIPS en un solo lugar, y funciona en el navegador del computador y del celular.";

export const SOLUCIONES: readonly Solucion[] = [
  {
    slug: "radiologia-oral", nombre: "Radiología oral",
    titulo: "Software para centros de radiología oral y maxilofacial",
    descripcion: "Recibe órdenes de tus doctores remitentes, agenda por sala, informa sobre un visor DICOM en el navegador y entrega resultados por enlace. Con RIPS y facturación.",
    h1: "Software para centros de radiología oral",
    resumen: "Mesial Hub conecta a tu centro con los odontólogos que te remiten. La orden llega digital, el estudio entra desde tus equipos, el radiólogo informa sobre la imagen y el resultado sale por un enlace protegido para el doctor y el paciente.",
    captura: { id: "informe", alt: "Informe radiológico de un estudio de demostración en Mesial Hub" },
    funciones: [
      ["Órdenes de tus remitentes", "Cada doctor pide el estudio desde su cuenta y sigue el estado sin llamar a recepción."],
      ["Agenda por sala y equipo", "Tomografía, panorámica e intraoral en una sola vista, con el paciente que sigue siempre a la mano."],
      ["Estudios que entran solos", "Un programa en el computador del centro sube lo que exportan tus equipos y lo asocia al paciente."],
      ["Informe sobre la imagen", "El radiólogo escribe el informe con el estudio abierto, agrega capturas y lo deja listo en PDF."],
      ["Entrega por enlace", "Doctor y paciente abren el resultado con un enlace y un código. Sin CD ni USB."],
      ["Seguimiento de remitentes", "Mira qué doctores dejaron de enviarte pacientes y retoma el contacto a tiempo."],
    ],
    pasos: [["El doctor crea la orden", "Elige los estudios y escribe el motivo."], ["Recepción agenda", "Asigna sala y hora, y marca la llegada."], ["El estudio entra", "Queda en la ficha, listo para el visor."], ["Sale el resultado", "Informe e imágenes para el doctor y el paciente."]],
    preguntas: [
      ["¿Sirve para tomografías CBCT?", "Sí. El visor abre tomografías CBCT, panorámicas y radiografías intraorales en formato DICOM desde el navegador."],
      ["¿Cómo llegan los estudios desde mis equipos?", "Un programa en el computador del centro vigila la carpeta donde el equipo exporta y sube cada estudio. También puedes cargar archivos DICOM o ZIP a mano."],
      ["¿El doctor remitente tiene que pagar o instalar algo?", "No tiene que instalar nada: entra desde el navegador para pedir estudios y ver sus resultados. Las condiciones comerciales se definen con cada centro."],
    ],
  },
  {
    slug: "clinica-odontologica", nombre: "Clínica odontológica",
    titulo: "Software para clínicas odontológicas: agenda, historia clínica y RIPS",
    descripcion: "Agenda, historia clínica odontológica, planes de tratamiento, imágenes, facturación electrónica y RIPS para clínicas con varios odontólogos. En la nube, sin instalar.",
    h1: "Software para clínicas odontológicas",
    resumen: "Mesial Hub reúne en una sola ficha las citas, la historia clínica, los estudios, el plan de tratamiento y las cuentas de cada paciente. Tu equipo deja de buscar datos en varios programas y cada persona ve solo lo que su rol permite.",
    captura: { id: "agenda", alt: "Agenda del día con citas en varias salas en Mesial Hub" },
    funciones: [
      ["Agenda del equipo", "Citas por sala y profesional, y reserva en línea para tus pacientes."],
      ["Historia clínica firmada", "Evoluciones con firma. Lo firmado no se edita: las correcciones quedan como entradas nuevas."],
      ["Planes de tratamiento", "Arma el plan por fases, preséntalo al paciente y sigue su avance."],
      ["Imágenes en la misma ficha", "Radiografías y tomografías junto a la historia, sin abrir otro programa."],
      ["Factura y RIPS", "Salen de la misma atención, sin volver a digitar los datos al final del mes."],
      ["Permisos por rol", "Recepción agenda y cobra; el contenido clínico lo ve solo el equipo médico."],
    ],
    pasos: [["Agenda la cita", "Desde recepción o por reserva en línea."], ["Atiende", "Historia, imágenes y plan en una pantalla."], ["Firma la evolución", "Queda fechada y no se puede cambiar."], ["Cobra", "Factura, abonos y saldo del paciente."]],
    preguntas: [
      ["¿Puedo manejar varios odontólogos?", "Sí. Cada profesional tiene su usuario, su agenda y sus permisos dentro de la misma clínica."],
      ["¿Genera los RIPS de odontología?", "Sí. Mesial Hub genera los RIPS a partir de la atención y te muestra qué dato falta antes de enviarlos."],
      ["¿Recepción puede leer la historia clínica?", "No. Recepción maneja citas, órdenes y cobros; el contenido clínico queda para el equipo médico."],
    ],
  },
  {
    slug: "odontologo-particular", nombre: "Odontólogo particular",
    titulo: "Software para odontólogos y consultorios particulares",
    descripcion: "Lleva tu consultorio odontológico desde el celular: pacientes, agenda, historia clínica firmada, radiografías y cobros en una sola cuenta, sin instalar programas.",
    h1: "Software para tu consultorio odontológico",
    resumen: "Si atiendes por tu cuenta, Mesial Hub te da agenda, historia clínica, imágenes y cobros en una sola cuenta. Lo abres en el navegador del computador o del celular, sin servidores ni programas que instalar.",
    captura: { id: "evolucion", alt: "Evolución clínica firmada de un paciente de demostración en Mesial Hub" },
    funciones: [
      ["Tu día de un vistazo", "Al entrar ves quién sigue, a qué hora y qué falta por hacer."],
      ["Historia clínica con firma", "Escribe la evolución al terminar la cita y déjala firmada."],
      ["Radiografías sin otro programa", "Abre los estudios de tus pacientes en el visor, también en el celular."],
      ["Pide estudios en línea", "Envía la orden al centro radiológico y recibe el informe en el mismo lugar."],
      ["Cobros simples", "Factura, registra abonos y mira quién tiene saldo."],
      ["Reserva en línea", "Comparte un enlace y tus pacientes escogen la hora."],
    ],
    pasos: [["Crea al paciente", "Con sus datos y su consentimiento."], ["Agenda", "Tú o el paciente, con un enlace."], ["Atiende y firma", "Evolución, plan e imágenes."], ["Cobra", "Y mira el saldo al instante."]],
    preguntas: [
      ["¿Puedo usarlo solo desde el celular?", "Sí. Las pantallas se adaptan al celular y las acciones del día quedan a un toque."],
      ["¿Necesito un servidor en el consultorio?", "No. Mesial Hub funciona en la nube: solo necesitas internet y un navegador."],
      ["¿Qué pasa si mi consultorio crece?", "Escríbenos y te ayudamos a pasar a una cuenta de clínica, con más profesionales, recepción y permisos por rol."],
    ],
  },
  {
    slug: "laboratorio-dental", nombre: "Laboratorio dental",
    titulo: "Software para laboratorios dentales: trabajos, entregas y cartera",
    descripcion: "Controla los trabajos de tu laboratorio dental por odontólogo cliente, sigue el estado de cada trabajo y lleva facturación y cartera sin hojas de cálculo.",
    h1: "Software para laboratorios dentales",
    resumen: "Mesial Hub organiza los trabajos de tu laboratorio por odontólogo cliente. Ves en qué estado va cada corona, puente o prótesis, qué se entrega pronto y qué falta por cobrar.",
    captura: { id: "laboratorio", alt: "Trabajos de un laboratorio dental de demostración en Mesial Hub" },
    funciones: [
      ["Trabajos por cliente", "Cada orden queda ligada al odontólogo que la pidió, con sus indicaciones."],
      ["Estado de cada trabajo", "Sabes qué está pendiente, enviado, recibido o entregado."],
      ["Entregas a tiempo", "Las fechas de entrega a la vista para decidir qué va primero."],
      ["Facturación", "Factura los trabajos sin volver a escribir los datos."],
      ["Cartera por odontólogo", "Mira quién debe, cuánto y desde cuándo."],
      ["Usuarios del equipo", "Cada persona entra con su cuenta y sus permisos."],
    ],
    pasos: [["Llega el trabajo", "Con cliente, tipo e indicaciones."], ["Entra a producción", "Cada cambio de estado queda registrado."], ["Se entrega", "Con la fecha acordada a la vista."], ["Se cobra", "Factura y cartera por cliente."]],
    preguntas: [
      ["¿Reemplaza mis hojas de cálculo?", "Sí, para los trabajos, la facturación y la cartera: todo queda ligado al odontólogo cliente."],
      ["¿Tiene funciones clínicas que no necesito?", "No. Una cuenta de laboratorio muestra solo trabajos, clientes, facturación y cartera."],
      ["¿Varias personas pueden trabajar a la vez?", "Sí. Cada una entra con su propio usuario desde su navegador."],
    ],
  },
  {
    slug: "visor-dicom-dental", nombre: "Visor DICOM dental",
    titulo: "Visor DICOM dental en línea para CBCT y radiografías",
    descripcion: "Abre tomografías CBCT, panorámicas y radiografías DICOM en el navegador o el celular, sin instalar un visor. Con informe y entrega al paciente en Mesial Hub.",
    h1: "Visor DICOM dental en el navegador",
    resumen: "Un visor DICOM abre las imágenes médicas en su formato original. El de Mesial Hub funciona en el navegador: abres una tomografía CBCT, una panorámica o una radiografía intraoral sin descargar el estudio ni instalar un programa, y con el informe al lado.",
    captura: { id: "visor", alt: "Visor DICOM de Mesial Hub con una radiografía panorámica sintética" },
    funciones: [
      ["Sin instalar nada", "Funciona en el navegador de Windows, Mac, tableta o celular."],
      ["Tomografía CBCT", "Recorre los cortes del volumen desde el mismo visor."],
      ["Panorámica e intraoral", "Ajusta el contraste, acerca y mide sobre la imagen."],
      ["Informe conectado", "Las capturas pasan al informe del radiólogo sin exportar archivos."],
      ["Acceso controlado", "Cada persona abre solo los estudios que tiene permitido ver."],
      ["Entrega por enlace", "Comparte el resultado con el doctor y el paciente, protegido con un código."],
    ],
    pasos: [["Sube el estudio", "Desde el equipo, en DICOM o ZIP."], ["Ábrelo", "En el navegador, sin descargarlo."], ["Infórmalo", "Con capturas de la misma imagen."], ["Entrégalo", "Por enlace, sin CD."]],
    preguntas: [
      ["¿Qué es un archivo DICOM?", "Es el formato estándar de las imágenes médicas. Guarda la imagen con su calidad original y los datos del estudio, por eso necesita un visor especial."],
      ["¿Puedo ver una tomografía en el celular?", "Sí. El visor abre el estudio en el navegador del celular. Para informar recomendamos una pantalla grande."],
      ["¿Es un visor gratuito para archivos sueltos?", "No. El visor hace parte de Mesial Hub y trabaja con los estudios guardados en la cuenta de tu centro."],
    ],
  },
];

export const PREGUNTAS: readonly Pregunta[] = [
  ["¿Qué es Mesial Hub?", DEFINICION],
  ["¿Para quién sirve?", "Para centros de radiología oral, clínicas y consultorios odontológicos, odontólogos particulares y laboratorios dentales. Cada tipo de centro ve solo los módulos que necesita."],
  ["¿Tengo que instalar un visor DICOM?", "No. El visor abre tomografías CBCT, panorámicas y radiografías intraorales en el navegador, también en el celular."],
  ["¿Genera RIPS y factura electrónica?", "Sí. Los RIPS y la factura electrónica salen de la misma atención. Para enviar la factura a la DIAN conectas la cuenta de tu proveedor tecnológico."],
  ["¿Cómo recibe el paciente sus resultados?", "Con un enlace y un código. Abre el informe y las imágenes desde su celular, sin CD ni USB."],
  ["¿Mis datos se mezclan con los de otros centros?", "No. La información de cada centro está separada y tiene su propio control de acceso."],
  ["¿Se conecta con otros sistemas?", "Sí. Tiene una API y avisos automáticos (webhooks) para conectar pacientes, órdenes, citas, estudios e informes con otros programas."],
  ["¿Cuánto cuesta?", "Depende del tipo de centro y de los módulos que uses. Cuéntanos cómo trabajas y te enviamos una propuesta."],
  ["¿Cómo empiezo?", "Solicita una demo. Te mostramos la plataforma con datos de ejemplo y definimos contigo la puesta en marcha."],
];

export const rutaSolucion = (s: Pick<Solucion, "slug">) => `/software/${s.slug}`;
