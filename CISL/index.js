const roundPlaces = 2;

const elementSelectExtinctionReason = document.getElementById(
  "causa-extincion",
);

/**
 * No hay indemnización para este motivo.
 */
const noSeverancePolicy = { severance: false };

const extinctionReasonPolicy = {
  mutuo_acuerdo: Object.assign({ noteList: ["49.1a"] }, noSeverancePolicy),
  causas_contractuales: Object.assign(
    { noteList: ["49.1b"] },
    noSeverancePolicy,
  ),
  expiracion: {
    noteList: ["49.1c"],
    severance: true,
    diasDeSalario: 12,
    limiteMensualidades: Infinity,
  },
  dimision: Object.assign({ noteList: ["49.1d"] }, noSeverancePolicy),
  extincion_causal: {
    noteList: ["50"],
    severance: true,
    diasDeSalario: 33,
    limiteMensualidades: 24,
  },
  traslado: {
    noteList: ["40"],
    severance: true,
    diasDeSalario: 20,
    limiteMensualidades: 12,
  },
  modificacion_sustancial: {
    noteList: ["41"],
    severance: true,
    diasDeSalario: 20,
    limiteMensualidades: 9,
  },
  despido_disciplinario: {
    noteList: ["54", "56"],
    severance: true,
    diasDeSalario: 33,
    limiteMensualidades: 24,
  },
  causas_objetivas: {
    noteList: ["52", "53"],
    severance: true,
    diasDeSalario: 20,
    limiteMensualidades: 12,
  },
  despido_colectivo: {
    noteList: ["51"],
    severance: true,
    diasDeSalario: 20,
    limiteMensualidades: 12,
  },
  fuerza_mayor: {
    noteList: ["51.7"],
    severance: true,
    diasDeSalario: 20,
    limiteMensualidades: 12,
  },
};

/**
 * Calcular la indemnización de un empleado.
 */
function calcularFiniquito() {
  const indemnizacionContext = calculateContext();
  const finiquitoContext = calculateContext();

  const { history: indemnizacionHistory, operator: indemnizacionOperator } =
    indemnizacionContext;
  const { history: finiquitoHistory, operator: finiquitoOperator } =
    finiquitoContext;

  const {
    add: addIndemnizacion,
    sub: subIndemnizacion,
    mul: mulIndemnizacion,
    div: divIndemnizacion,
    percent: percentIndemnizacion,
  } = indemnizacionOperator;

  const {
    add: addFiniquito,
    sub: subFiniquito,
    mul: mulFiniquito,
    div: divFiniquito,
    percent: percentFiniquito,
  } = finiquitoOperator;

  const unitEuro = { unit: "€" };
  const unitDias = { unit: "días" };
  const unitEurosDia = { unit: "€/día" };
  const unitNone = { unit: undefined };

  const causa = elementSelectExtinctionReason.value;

  if (!causa) {
    renderOutput(
      indemnizacionHistory,
      "\\text{{Error}}",
      "Selecciona un motivo de la extinción.",
      [],
    );
    return;
  }

  const policy = extinctionReasonPolicy[causa];

  if (!policy) {
    renderOutput(
      indemnizacionHistory,
      "\\text{{Error}}",
      "Motivo de la extinción no válido.",
      [],
    );
    return;
  }

  const getNumberValue = (input) => {
    const parsed = Number(input?.value ?? 0);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const getDateValue = (value) => {
    if (!value) return null;
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime()) ? null : date;
  };

  const getDaysBetweenInclusive = (startDate, endDate) => {
    if (!startDate || !endDate) return 0;
    const startUtc = Date.UTC(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate(),
    );
    const endUtc = Date.UTC(
      endDate.getFullYear(),
      endDate.getMonth(),
      endDate.getDate(),
    );

    if (endUtc < startUtc) return 0;

    return Math.floor((endUtc - startUtc) / 86400000) + 1;
  };

  const getOverlappingDays = (startDate, endDate, rangeStart, rangeEnd) => {
    if (!startDate || !endDate) return 0;
    const effectiveStart = startDate > rangeStart ? startDate : rangeStart;
    const effectiveEnd = endDate < rangeEnd ? endDate : rangeEnd;
    return getDaysBetweenInclusive(effectiveStart, effectiveEnd);
  };

  const getDaysWorkedInMonth = (startDate, endDate) => {
    if (!endDate) return 0;
    const monthStart = new Date(endDate.getFullYear(), endDate.getMonth(), 1);
    const effectiveStart = startDate && startDate > monthStart
      ? startDate
      : monthStart;
    return getDaysBetweenInclusive(effectiveStart, endDate);
  };

  const getSeniorityFromDates = (startValue, endValue) => {
    const startDate = getDateValue(startValue);
    const endDate = getDateValue(endValue);

    if (!startDate || !endDate || endDate < startDate) {
      return { anos: 0, meses: 0, dias: 0 };
    }

    let anos = endDate.getFullYear() - startDate.getFullYear();
    let meses = endDate.getMonth() - startDate.getMonth();
    let dias = endDate.getDate() - startDate.getDate();

    if (dias < 0) {
      meses -= 1;
      const lastMonth = new Date(endDate.getFullYear(), endDate.getMonth(), 0);
      dias += lastMonth.getDate();
    }

    if (meses < 0) {
      anos -= 1;
      meses += 12;
    }

    return {
      anos: Math.max(0, anos),
      meses: Math.max(0, meses),
      dias: Math.max(0, dias),
    };
  };

  const salarioMensual = getNumberValue(document.getElementById("salario"));
  const fechaInicio = document.getElementById("fecha-inicio")?.value;
  const fechaFin = document.getElementById("fecha-fin")?.value;
  const startDate = getDateValue(fechaInicio);
  const endDate = getDateValue(fechaFin);

  const {
    anos = 0,
    meses = 0,
    dias = 0,
  } = getSeniorityFromDates(fechaInicio, fechaFin);

  const preavisoDias = getNumberValue(document.getElementById("preaviso"));
  const diasTrabajadosTotal = getDaysBetweenInclusive(
    startDate,
    endDate,
  );

  const inicioAnio = new Date(
    endDate.getFullYear(),
    0,
    1,
  );

  const diasDevengoVacaciones = getDaysBetweenInclusive(
    inicioAnio,
    endDate,
  );

  const vacacionesGeneradas = divFiniquito(
    mulFiniquito(
      30,
      diasDevengoVacaciones,
      unitDias,
      unitDias,
      unitDias,
    ),
    365,
    unitDias,
    unitDias,
    unitDias,
  );

  const pagaExtra = getNumberValue(document.getElementById("paga-extra"));
  const numeroPagasExtra = getNumberValue(
    document.getElementById("numero-pagas"),
  );
  const esPagaExtraProrateada =
    document.getElementById("pagas-prorrateadas")?.checked ?? true;
  const devengoExtra =
    document.querySelector('input[name="devengo_extra"]:checked')?.value ??
      "anual";

  // Indemnización
  let indemnizacion = 0;
  let indemnizacionFormula = "\\text{{Indemnización}} = 0 \\text{{ €}}";
  let indemnizacionMessage = "El empleado obtendrá una indemnización de 0 €";

  if (policy.severance) {
    let salarioAnualIndemnizacion = 0;

    if (esPagaExtraProrateada) {
      salarioAnualIndemnizacion = mulIndemnizacion(
        salarioMensual,
        12,
        unitEuro,
        undefined,
        unitEuro,
      );
    } else {
      const salarioBaseAnual = mulIndemnizacion(
        salarioMensual,
        12,
        unitEuro,
        undefined,
        unitEuro,
      );
      const salarioExtraAnual = mulIndemnizacion(
        pagaExtra,
        numeroPagasExtra,
        unitEuro,
        undefined,
        unitEuro,
      );
      salarioAnualIndemnizacion = addIndemnizacion(
        salarioBaseAnual,
        salarioExtraAnual,
        unitEuro,
        unitEuro,
        unitEuro,
      );
    }

    const salarioDiarioIndemnizacion = divIndemnizacion(
      salarioAnualIndemnizacion,
      365,
      unitEuro,
      unitDias,
      unitEurosDia,
    );

    const mesesIndemnizables = meses + (dias > 0 ? 1 : 0);

    indemnizacionHistory.push(
      `\\text{{Antigüedad exacta: }} ${anos} \\text{{ años}}, ${meses} \\text{{ meses}}, ${dias} \\text{{ días}}`,
    );
    indemnizacionHistory.push(
      `\\text{{Meses indemnizables: }} ${mesesIndemnizables}`,
    );

    const diasIndemnizacionAnios = mulIndemnizacion(
      policy.diasDeSalario,
      anos,
      unitDias,
      undefined,
      unitDias,
    );
    const diasIndemnizacionMeses = divIndemnizacion(
      mulIndemnizacion(
        policy.diasDeSalario,
        mesesIndemnizables,
        unitDias,
        undefined,
        unitDias,
      ),
      12,
      unitDias,
      undefined,
      unitDias,
    );
    const totalDiasIndemnizacion = addIndemnizacion(
      diasIndemnizacionAnios,
      diasIndemnizacionMeses,
      unitDias,
      unitDias,
      unitDias,
    );

    indemnizacion = mulIndemnizacion(
      salarioDiarioIndemnizacion,
      totalDiasIndemnizacion,
      unitEurosDia,
      unitDias,
      unitEuro,
    );

    if (policy.limiteMensualidades !== Infinity) {
      const topeLegalValue = (salarioAnualIndemnizacion / 12) *
        policy.limiteMensualidades;

      if (indemnizacion > topeLegalValue) {
        const salarioMensualPromedio = divIndemnizacion(
          salarioAnualIndemnizacion,
          12,
          unitEuro,
          undefined,
          unitEuro,
        );
        const topeLegal = mulIndemnizacion(
          salarioMensualPromedio,
          policy.limiteMensualidades,
          unitEuro,
          undefined,
          unitEuro,
        );

        indemnizacion = topeLegal;
        indemnizacionHistory.push(
          `\\text{{Aplica tope legal: Indemnización reducida a }} ${topeLegal} \\text{{ €}}`,
        );
      }
    }

    indemnizacionFormula =
      `\\text{{Indemnización}} = ${indemnizacion} \\text{{ €}}`;
    indemnizacionMessage =
      `El empleado obtendrá una indemnización de ${indemnizacion} €`;
  }

  // Finiquito
  let salarioAnualFiniquito = 0;

  if (esPagaExtraProrateada) {
    salarioAnualFiniquito = mulFiniquito(
      salarioMensual,
      12,
      unitEuro,
      undefined,
      unitEuro,
    );
  } else {
    const salarioBaseAnual = mulFiniquito(
      salarioMensual,
      12,
      unitEuro,
      undefined,
      unitEuro,
    );
    const salarioExtraAnual = mulFiniquito(
      pagaExtra,
      numeroPagasExtra,
      unitEuro,
      undefined,
      unitEuro,
    );
    salarioAnualFiniquito = addFiniquito(
      salarioBaseAnual,
      salarioExtraAnual,
      unitEuro,
      unitEuro,
      unitEuro,
    );
  }

  const salarioDiarioFiniquito = divFiniquito(
    salarioAnualFiniquito,
    365,
    unitEuro,
    unitDias,
    unitEurosDia,
  );
  const salarioDiaMes = divFiniquito(
    salarioMensual,
    30,
    unitEuro,
    unitDias,
    unitEurosDia,
  );
  const diasTrabajadosMes = getDaysWorkedInMonth(startDate, endDate);

  finiquitoHistory.push(
    `\\text{{Días trabajados en el mes: }} ${diasTrabajadosMes} \\text{{ días}}`,
  );

  const salarioPendiente = mulFiniquito(
    salarioDiaMes,
    diasTrabajadosMes,
    unitEurosDia,
    unitDias,
    unitEuro,
  );

  finiquitoHistory.push(
    `\\text{{Vacaciones generadas: }} ${vacacionesGeneradas} \\text{{ días}}`,
  );

  const vacacionesImporte = mulFiniquito(
    salarioDiaMes,
    vacacionesGeneradas,
    unitEurosDia,
    unitDias,
    unitEuro,
  );

  let pagasExtraImporte = 0;

  /**
   * Devengo proporcional de una paga extra.
   */
  const calcularPagaExtra = (
    fechaDevengoInicio,
    fechaDevengoFin,
    importePaga,
    etiqueta,
  ) => {
    const diasPeriodo = getDaysBetweenInclusive(
      fechaDevengoInicio,
      fechaDevengoFin,
    );

    // Utilizamos startDate para contabilizar solo los días realmente trabajados en este periodo
    const effectiveWorkerStart = startDate || fechaDevengoInicio;

    const diasDevengados = getOverlappingDays(
      effectiveWorkerStart,
      endDate,
      fechaDevengoInicio,
      fechaDevengoFin,
    );

    finiquitoHistory.push(
      `\\text{{${etiqueta}: }} ${diasDevengados} \\text{{ días de }} ${diasPeriodo} \\text{{ días}}`,
    );

    if (diasPeriodo <= 0 || diasDevengados <= 0) {
      return 0;
    }

    const proporcion = divFiniquito(
      diasDevengados,
      diasPeriodo,
      unitDias,
      unitDias,
      unitNone,
    );

    return mulFiniquito(
      importePaga,
      proporcion,
      unitEuro,
      unitNone,
      unitEuro,
    );
  };

  /**
   * PAGAS EXTRA PRORRATEADAS
   *
   * Sólo corresponde la parte proporcional del mes
   * trabajado hasta la fecha de extinción.
   */
  if (esPagaExtraProrateada) {
    const diasTrabajadosMesActual = diasTrabajadosMes;

    finiquitoHistory.push(
      `\\text{{Pagas extra prorrateadas: }} ${diasTrabajadosMesActual} \\text{{ días}}`,
    );

    const pagaExtraMensual = numeroPagasExtra > 0
      ? divFiniquito(
        mulFiniquito(
          pagaExtra,
          numeroPagasExtra,
          unitEuro,
          undefined,
          unitEuro,
        ),
        12,
        unitEuro,
        undefined,
        unitEuro,
      )
      : 0;

    const pagaExtraDia = divFiniquito(
      pagaExtraMensual,
      30,
      unitEuro,
      unitDias,
      unitEurosDia,
    );

    pagasExtraImporte = mulFiniquito(
      pagaExtraDia,
      diasTrabajadosMesActual,
      unitEurosDia,
      unitDias,
      unitEuro,
    );
  } /**
   * PAGAS EXTRA NO PRORRATEADAS
   */
  else if (
    pagaExtra > 0 &&
    numeroPagasExtra > 0 &&
    endDate
  ) {
    const year = endDate.getFullYear();
    const importeTotalExtras = mulFiniquito(
      pagaExtra,
      numeroPagasExtra,
      unitEuro,
      undefined,
      unitEuro,
    );

    if (devengoExtra === "semestral") {
      /**
       * DEVENGO SEMESTRAL
       * Parte proporcional de los días trabajados en el semestre actual.
       */
      const primerSemestre = endDate.getMonth() <= 5; // 0-5 es de Enero a Junio

      const inicioDevengo = primerSemestre
        ? new Date(year, 0, 1)
        : new Date(year, 6, 1);

      const finDevengo = primerSemestre
        ? new Date(year, 5, 30) // 30 de Junio
        : new Date(year, 11, 31); // 31 de Diciembre

      const importeSemestre = divFiniquito(
        importeTotalExtras,
        2,
        unitEuro,
        undefined,
        unitEuro,
      );

      pagasExtraImporte = calcularPagaExtra(
        inicioDevengo,
        finDevengo,
        importeSemestre,
        primerSemestre ? "Pagas extra (1º semestre)" : "Pagas extra (2º semestre)"
      );
    } else {
      /**
       * DEVENGO ANUAL
       * Parte proporcional de la cuantía total de pagas extra 
       * respecto a los días trabajados del año actual.
       */
      const inicioAnio = new Date(year, 0, 1);
      const finAnio = new Date(year, 11, 31);

      pagasExtraImporte = calcularPagaExtra(
        inicioAnio,
        finAnio,
        importeTotalExtras,
        "Pagas extra (devengo anual)"
      );
    }
  } else {
    finiquitoHistory.push(
      "\\text{{Pagas extra: }} 0 \\text{{ €}}",
    );
  }

  const preavisoPolicy = {
    dimision: "subtract",
    causas_objetivas: "add",
    despido_colectivo: "add",
    expiracion: "add",
  };

  const preavisoImpacto = preavisoPolicy[causa] ?? "none";
  let preavisoImporte = 0;

  if (preavisoDias > 0 && preavisoImpacto !== "none") {
    finiquitoHistory.push(
      `\\text{{Preaviso: }} ${preavisoDias} \\text{{ días}}`,
    );
    preavisoImporte = mulFiniquito(
      salarioDiarioFiniquito,
      preavisoDias,
      unitEurosDia,
      unitDias,
      unitEuro,
    );
  } else if (preavisoDias > 0) {
    finiquitoHistory.push(
      `\\text{{Preaviso: }} ${preavisoDias} \\text{{ días (sin efecto)}}`,
    );
  }

  let finiquitoTotal = addFiniquito(
    salarioPendiente,
    vacacionesImporte,
    unitEuro,
    unitEuro,
    unitEuro,
  );
  finiquitoTotal = addFiniquito(
    finiquitoTotal,
    pagasExtraImporte,
    unitEuro,
    unitEuro,
    unitEuro,
  );

  if (preavisoImpacto === "add") {
    finiquitoTotal = addFiniquito(
      finiquitoTotal,
      preavisoImporte,
      unitEuro,
      unitEuro,
      unitEuro,
    );
  }

  if (preavisoImpacto === "subtract") {
    finiquitoTotal = subFiniquito(
      finiquitoTotal,
      preavisoImporte,
      unitEuro,
      unitEuro,
      unitEuro,
    );
  }

  const finiquitoFormula =
    `\\text{{Finiquito}} = ${finiquitoTotal} \\text{{ €}}`;
  const finiquitoMessage =
    `El empleado obtendrá un finiquito de ${finiquitoTotal} €`;
  const finiquitoLaws = [
    ...policy.noteList.map((n) => legalNotes[n]),
    legalNotes[31],
  ].filter(Boolean);

  renderOutputSections([
    {
      title: "Indemnización",
      history: indemnizacionHistory,
      formula: indemnizacionFormula,
      message: indemnizacionMessage,
      laws: policy.noteList.map((n) => legalNotes[n]),
    },
    {
      title: "Finiquito",
      history: finiquitoHistory,
      formula: finiquitoFormula,
      message: finiquitoMessage,
      laws: finiquitoLaws,
    },
  ]);
}

function calculateContext() {
  const operationMap = {
    "+": (a, b) => a + b,
    "-": (a, b) => a - b,
    "\\times": (a, b) => a * b,
    "\\div": (a, b) => a / b,
    "\\% \\text{{ de }}": (a, b) => (a / 100) * b,
  };
  const operationNameMap = {
    "+": "add",
    "-": "sub",
    "\\times": "mul",
    "\\div": "div",
    "\\% \\text{{ de }}": "percent",
  };

  const closureContext = { history: [], operator: {} };
  const { history, operator } = closureContext;

  function createOperatorFunction(operatorName, functionName) {
    const operatorImplementation = operationMap[operatorName];
    const noDetails = { label: undefined, unit: undefined };

    function symbolicPart(label, value, unitType) {
      return `${
        label === undefined
          ? unitType === undefined ? value : `${value} \\text{{ ${unitType} }}`
          : unitType === undefined
          ? `\\text{{ ${label} }}`
          : `\\text{{ ${label} ${unitType} }}`
      }`;
    }

    function literalPart(literalValue, unitType) {
      return symbolicPart(undefined, literalValue, unitType);
    }

    function operatorFunction(
      a,
      b,
      { label: labelA, unit: unitA } = noDetails,
      { label: labelB, unit: unitB } = noDetails,
      { label: labelC, unit: unitC } = Object.assign(
        {
          label: undefined,
          unit: undefined,
        },
        { unit: unitA ?? unitB },
      ),
    ) {
      const scaleFactor = 10 ** roundPlaces;
      const functionResult =
        Math.round(operatorImplementation(a, b) * scaleFactor) / scaleFactor;
      const skipLabel = labelA === undefined && labelB === undefined &&
        labelC === undefined;

      if (!skipLabel) {
        history.push(
          `${symbolicPart(labelA, a, unitA)} ${operatorName} ${
            symbolicPart(
              labelB,
              b,
              unitB,
            )
          } = ${symbolicPart(labelC, functionResult, unitC)} = ${
            literalPart(
              a,
              unitA,
            )
          } ${operatorName} ${literalPart(b, unitB)} = ${
            literalPart(
              functionResult,
              unitC,
            )
          }`,
        );
      } else {
        history.push(
          `${literalPart(a, unitA)} ${operatorName} ${
            literalPart(
              b,
              unitB,
            )
          } = ${literalPart(functionResult, unitC)}`,
        );
      }

      return functionResult;
    }

    return (operator[operatorFunction.name = functionName] = operatorFunction);
  }

  Object.keys(operationMap).forEach((operatorName) =>
    createOperatorFunction(operatorName, operationNameMap[operatorName])
  );

  return closureContext;
}

// --- UTILIDADES ---
function buildStepsHTML(history) {
  let stepsHTML = "<ul>";
  history.forEach((paso) => {
    stepsHTML += `<li>$$${paso}$$</li>`;
  });
  stepsHTML += "</ul>";
  return stepsHTML;
}

function renderOutputSections(sections) {
  const resultPanel = document.getElementById("result-panel");
  const sectionsHTML = sections
    .map((section, index) => {
      const stepsHTML = buildStepsHTML(section.history);
      const lawsHTML = section.laws && section.laws.length > 0
        ? `<div class="console-legal">${
          section.laws
            .map((l) => `<p>$$ \\textit{{ ${l} }} $$</p>`)
            .join("")
        }</div>`
        : "";
      const divider = index < sections.length - 1
        ? '<hr class="console-divider" />'
        : "";

      return `
        <div class="console-section">
            <div class="console-cols">
                <div class="console-col-left">${stepsHTML}</div>
                <div class="console-col-right">
                    <p class="console-section-title">${section.title}</p>
                    <div class="console-final">$$ \\rightarrow \\text{{ ${section.message} }} $$</div>
                    ${lawsHTML}
                </div>
            </div>
        </div>
        ${divider}`;
    })
    .join("");

  resultPanel.innerHTML = sectionsHTML;

  MathJax.typesetPromise();
}

function renderOutput(history, formula, message, laws) {
  const resultPanel = document.getElementById("result-panel");
  const stepsHTML = buildStepsHTML(history);
  const lawsHTML = laws && laws.length > 0
    ? `<div class="console-legal">${
      laws
        .map((l) => `<p>$$ \\textit{{ ${l} }} $$</p>`)
        .join("")
    }</div>`
    : "";

  resultPanel.innerHTML = `
        <div class="console-cols">
            <div class="console-col-left">${stepsHTML}</div>
            <div class="console-col-right">
                <p>$$${formula}$$</p>
                <div class="console-final">$$ \\rightarrow \\text{{ ${message} }} $$</div>
                ${lawsHTML}
            </div>
        </div>`;

  MathJax.typesetPromise();
}

document.addEventListener("DOMContentLoaded", () => {
  const customSelect = document.getElementById("custom-select-extincion");
  if (!customSelect) return;

  const trigger = customSelect.querySelector(".custom-select-trigger");
  const triggerSpan = trigger.querySelector("span");
  const optionsDiv = customSelect.querySelector(".custom-options");
  const options = customSelect.querySelectorAll(".custom-option");
  const hiddenInput = document.getElementById("causa-extincion");

  trigger.addEventListener("click", (e) => {
    e.stopPropagation();
    customSelect.classList.toggle("open");
  });

  options.forEach((option) => {
    option.addEventListener("click", () => {
      options.forEach((opt) => opt.classList.remove("selected"));

      option.classList.add("selected");

      triggerSpan.textContent = option.textContent;
      hiddenInput.value = option.getAttribute("data-value");

      triggerSpan.style.color = "var(--text)";

      customSelect.classList.remove("open");
    });
  });

  document.addEventListener("click", (e) => {
    if (!customSelect.contains(e.target)) {
      customSelect.classList.remove("open");
    }
  });
});

const legalNotes = {
  31: "ET Art. 31. Gratificaciones extraordinarias.",
  40: "ET Art. 40. Movilidad geográfica.",
  "49.1a": "ET Art. 49.1.a. Extinción del contrato.",
  "49.1b": "ET Art. 49.1.b. Extinción del contrato.",
  "49.1c": "ET Art. 49.1.c. Extinción del contrato.",
  "49.1d": "ET Art. 49.1.d. Extinción del contrato.",
  "49.1e": "ET Art. 49.1.e. Extinción del contrato.",
  "49.1f": "ET Art. 49.1.f. Extinción del contrato.",
  "49.1g": "ET Art. 49.1.f. Extinción del contrato.",
  50: "ET Art. 50. Extinción por voluntad del trabajador.",
  51: "ET Art. 51. Despido colectivo.",
  51.7: "ET Art. 51.7. Despido por fuerza mayor.",
  52: "ET Art. 52. Extinción del contrato por causas objetivas",
  53: "ET Art. 53. Forma y efectos de la extinción por causas objetivas.",
  54: "ET Art. 54. Despido disciplinario.",
  56: "ET Art. 56. Despido improcedente",
  31: "ET Art. 31. Gratificaciones extraordinarias.",
};

function limpiarTodo() {
  [
    "salario",
    "fecha-inicio",
    "fecha-fin",
    "preaviso",
    "vacaciones",
    "paga-extra",
    "numero-pagas",
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;

    if (el.type === "checkbox") el.checked = false;
    else if (el.type === "radio") el.checked = false;
    else el.value = "";
  });

  const pagasProrrateadas = document.getElementById("pagas-prorrateadas");
  if (pagasProrrateadas) pagasProrrateadas.checked = false;

  const customSelect = document.getElementById("custom-select-extincion");
  const hiddenInput = document.getElementById("causa-extincion");

  if (hiddenInput) hiddenInput.value = "";

  if (customSelect) {
    const triggerSpan = customSelect.querySelector(
      ".custom-select-trigger span",
    );
    const options = customSelect.querySelectorAll(".custom-option");

    if (triggerSpan) {
      triggerSpan.textContent = "Selecciona una opción";
      triggerSpan.style.color = "";
    }

    options.forEach((opt) => opt.classList.remove("selected"));
    customSelect.classList.remove("open");
  }

  const panel = document.getElementById("result-panel");
  if (panel) panel.innerHTML = "";

  if (window.MathJax?.typesetClear) {
    MathJax.typesetClear();
  }
}