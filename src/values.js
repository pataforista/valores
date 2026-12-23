"use strict";

import { safeJSONParse, LS, emitDataChange, normalizeText } from "./utils.js";

export const valuesData = [
    { id: 1, name: "Aceptación", domain: "growth", def: "Abrirme y aceptarme tal como soy, a los demás y a la vida." },
    { id: 2, name: "Aventura", domain: "leisure", def: "Explorar lugares, ideas o experiencias desconocidas." },
    { id: 3, name: "Asertividad", domain: "rel", def: "Defender respetuosamente mis derechos y pedir lo que quiero." },
    { id: 4, name: "Autenticidad", domain: "growth", def: "Actuar con autenticidad y sinceridad conmigo y con los demás." },
    { id: 5, name: "Belleza", domain: "growth", def: "Apreciar, crear, nutrir o cultivar la belleza en mí, en los demás y en el entorno." },
    { id: 6, name: "Cuidado", domain: "rel", def: "Cuidar de otras personas, de los seres vivos y de los lugares." },
    { id: 7, name: "Desafío", domain: "growth", def: "Asumir retos que me impulsen a crecer, aprender y mejorar." },
    { id: 8, name: "Compasión", domain: "rel", def: "Acercarme al sufrimiento, propio o ajeno, con deseo de aliviarlo." },
    { id: 9, name: "Conexión", domain: "rel", def: "Participar plenamente en lo que hago y estar presente con los demás." },
    { id: 10, name: "Contribución", domain: "work", def: "Contribuir, ayudar o hacer una diferencia positiva para mí o para los demás." },
    { id: 11, name: "Conformidad", domain: "work", def: "Respetar acuerdos, reglas y obligaciones que elijo sostener." },
    { id: 12, name: "Cooperación", domain: "rel", def: "Cooperar y colaborar con los demás." },
    { id: 13, name: "Coraje", domain: "growth", def: "Persistir ante el miedo, la amenaza o la dificultad." },
    { id: 14, name: "Creatividad", domain: "leisure", def: "Crear, imaginar o explorar formas nuevas de hacer las cosas." },
    { id: 15, name: "Curiosidad", domain: "growth", def: "Explorar y descubrir con apertura e interés." },
    { id: 16, name: "Estímulo", domain: "leisure", def: "Alentar y recompensar el comportamiento que valoro en mí o en otros." },
    { id: 17, name: "Igualdad", domain: "rel", def: "Reconocer en toda persona la misma dignidad y los mismos derechos." },
    { id: 18, name: "Emoción", domain: "leisure", def: "Buscar experiencias intensas que me hagan sentir con vida." },
    { id: 19, name: "Equidad", domain: "rel", def: "Dar a cada quien según lo que necesita, no a todos lo mismo." },
    { id: 20, name: "Salud física", domain: "growth", def: "Cuidar mi cuerpo con movimiento, descanso y alimentación." },
    { id: 21, name: "Flexibilidad", domain: "growth", def: "Adaptarme fácilmente a circunstancias cambiantes." },
    { id: 22, name: "Libertad", domain: "leisure", def: "Elegir cómo vivo y me comporto (o ayudar a otros a hacerlo)." },
    { id: 23, name: "Amabilidad", domain: "rel", def: "Tratar a los demás con calidez y cortesía." },
    { id: 24, name: "Perdón", domain: "rel", def: "Practicar el perdón hacia mí y hacia los demás." },
    { id: 25, name: "Diversión", domain: "leisure", def: "Jugar, reír y disfrutar sin otro propósito." },
    { id: 26, name: "Generosidad", domain: "rel", def: "Compartir y dar con desprendimiento." },
    { id: 27, name: "Gratitud", domain: "growth", def: "Agradecer y apreciar lo valioso en mí, en los demás y en la vida." },
    { id: 28, name: "Honestidad", domain: "rel", def: "Actuar con verdad y sinceridad conmigo y con los demás." },
    { id: 29, name: "Humor", domain: "leisure", def: "Ver y apreciar el lado humorístico de la vida." },
    { id: 30, name: "Humildad", domain: "growth", def: "Actuar con modestia y dejar que mis acciones hablen." },
    { id: 31, name: "Laboriosidad", domain: "work", def: "Trabajar con constancia y dedicación." },
    { id: 32, name: "Independencia", domain: "work", def: "Sostener mi autonomía y elegir cómo hacer las cosas." },
    { id: 33, name: "Intimidad", domain: "rel", def: "Abrirme y compartirme emocional o físicamente en relaciones cercanas." },
    { id: 34, name: "Justicia", domain: "rel", def: "Defender lo que es justo y actuar ante un abuso." },
    { id: 35, name: "Bondad", domain: "rel", def: "Hacer el bien con gestos concretos, aunque nadie los note." },
    { id: 36, name: "Amor", domain: "rel", def: "Actuar con amor o cariño hacia mí y hacia los demás." },
    { id: 37, name: "Atención plena", domain: "growth", def: "Estar presente y con apertura a mi experiencia aquí y ahora." },
    { id: 38, name: "Orden", domain: "work", def: "Mantener orden y organización en lo que hago." },
    { id: 39, name: "Mente abierta", domain: "growth", def: "Considerar otros puntos de vista y sopesar evidencia con justicia." },
    { id: 40, name: "Paciencia", domain: "growth", def: "Esperar tranquilamente lo que quiero." },
    { id: 41, name: "Persistencia", domain: "growth", def: "Continuar con determinación a pesar de dificultades." },
    { id: 42, name: "Placer", domain: "leisure", def: "Crear y dar placer a mí y a los demás." },
    { id: 43, name: "Poder", domain: "work", def: "Influir con propósito, organizar y asumir liderazgo responsable." },
    { id: 44, name: "Reciprocidad", domain: "rel", def: "Equilibrio justo entre dar y recibir en relaciones." },
    { id: 45, name: "Respeto", domain: "rel", def: "Tratar con consideración, educación y respeto." },
    { id: 46, name: "Responsabilidad", domain: "work", def: "Rendir cuentas de mis acciones." },
    { id: 47, name: "Romance", domain: "rel", def: "Mostrar y expresar afecto fuerte." },
    { id: 48, name: "Seguridad", domain: "growth", def: "Asegurar, proteger o garantizar mi seguridad o la de otros." },
    { id: 49, name: "Autoconciencia", domain: "growth", def: "Observar mis pensamientos, sentimientos y acciones." },
    { id: 50, name: "Autocuidado", domain: "growth", def: "Atender mi bienestar y mis propias necesidades." },
    { id: 51, name: "Autodesarrollo", domain: "growth", def: "Seguir creciendo/mejorando en conocimientos, habilidades o carácter." },
    { id: 52, name: "Autocontrol", domain: "growth", def: "Regular mis impulsos para actuar según lo que me importa." },
    { id: 53, name: "Sensualidad", domain: "leisure", def: "Disfrutar experiencias que estimulan los cinco sentidos." },
    { id: 54, name: "Sexualidad", domain: "leisure", def: "Explorar o expresar mi sexualidad." },
    { id: 55, name: "Espiritualidad", domain: "growth", def: "Conectarme con cosas más grandes que yo." },
    { id: 56, name: "Habilidad", domain: "work", def: "Practicar y mejorar continuamente mis habilidades." },
    { id: 57, name: "Apoyo", domain: "rel", def: "Alentar y estar disponible para apoyarme y apoyar a los demás." },
    { id: 58, name: "Confiabilidad", domain: "rel", def: "Actuar con lealtad y sinceridad, y cumplir lo que digo." },
    // Ampliaciones: del 1001 en adelante. Del 59 al 1000 puede haber valores propios ya guardados.
    { id: 1001, name: "Amistad", domain: "rel", def: "Dedicar tiempo y presencia a mis amistades." },
    { id: 1002, name: "Comunidad", domain: "rel", def: "Participar y colaborar con el lugar o grupo al que pertenezco." },
    { id: 1003, name: "Aprendizaje", domain: "work", def: "Estudiar y entender cosas nuevas por el gusto de saber." },
    { id: 1004, name: "Descanso", domain: "leisure", def: "Darme pausas sin tener que ganármelas." },
    { id: 1005, name: "Escucha", domain: "rel", def: "Prestar atención completa a lo que otra persona dice." },
    { id: 1006, name: "Integridad", domain: "work", def: "Actuar igual cuando me ven y cuando no." },
    { id: 1007, name: "Sencillez", domain: "growth", def: "Vivir con lo necesario y dejar lo que me sobra." },
    { id: 1008, name: "Naturaleza", domain: "leisure", def: "Pasar tiempo con la tierra, las plantas y los animales." }
];

const LAST_ORIGINAL_ID = 58;
const FIRST_CUSTOM_ID = 100000;
const deckIds = new Set(valuesData.map(v => v.id));

/** ¿Lo creó la persona? Solo esos valores se pueden editar o eliminar. */
export const isCustomValue = (value) => !deckIds.has(value.id);

valuesData.sort((a, b) => a.name.localeCompare(b.name));

const customValues = safeJSONParse(localStorage.getItem(LS.customValues), []);
if (Array.isArray(customValues) && customValues.length > 0) {
    const own = customValues.filter(v => v?.id && v?.name && v?.def);
    // Si alguien ya había creado, p. ej., «Amistad», manda la suya: no se repite en el mazo.
    const ownNames = new Set(own.map(v => normalizeText(v.name)));
    const deck = valuesData.filter(v => v.id <= LAST_ORIGINAL_ID || !ownNames.has(normalizeText(v.name)));
    valuesData.splice(0, valuesData.length, ...deck, ...own);
    valuesData.sort((a, b) => a.name.localeCompare(b.name));
}

// Valores del mazo que cambiaron de nombre. Pasos y exposiciones guardan el
// nombre, no el id: se actualizan al cargar (también tras restaurar un respaldo antiguo).
const RENAMED = {
    "Industria": "Laboriosidad",
    "Fitness": "Salud física",
    "Confianza": "Confiabilidad",
    "Mindfulness": "Atención plena"
};

function migrateRenamedValues() {
    // Un valor propio con el nombre antiguo es de la persona: no se toca.
    const newNameOf = (name) => Object.hasOwn(RENAMED, name) && !valuesData.some(v => v.name === name) ? RENAMED[name] : null;
    [LS.actions, LS.exposureItems, LS.exposureLog].forEach(key => {
        const list = safeJSONParse(localStorage.getItem(key), []);
        const affected = Array.isArray(list) ? list.filter(entry => newNameOf(entry?.value)) : [];
        if (affected.length === 0) return;
        affected.forEach(entry => { entry.value = newNameOf(entry.value); });
        localStorage.setItem(key, JSON.stringify(list));
    });
}
migrateRenamedValues();

export const MAX_VALUES = 10;

let activeValuesRaw = safeJSONParse(localStorage.getItem(LS.values), []);
if (activeValuesRaw.length > 0 && typeof activeValuesRaw[0] === "object" && activeValuesRaw[0] !== null) {
    activeValuesRaw = activeValuesRaw.map(v => v.id).filter(id => id !== undefined);
    localStorage.setItem(LS.values, JSON.stringify(activeValuesRaw));
}
let activeValues = activeValuesRaw; // Stores only IDs

export function getActiveValues() {
    // Resolve IDs against current valuesData (which includes custom values loaded at startup)
    return activeValues.map(id => valuesData.find(v => v.id === id)).filter(v => v !== undefined);
}

export function setActiveValues(v) {
    if (v.length > 0 && typeof v[0] === "object" && v[0] !== null) {
        activeValues = v.map(item => item.id);
    } else {
        activeValues = v;
    }
    localStorage.setItem(LS.values, JSON.stringify(activeValues));
    emitDataChange();
}

export function computeNextCustomId() {
    const ids = valuesData.map(v => v.id).filter(id => Number.isFinite(id));
    return Math.max(FIRST_CUSTOM_ID - 1, ...ids) + 1;
}
