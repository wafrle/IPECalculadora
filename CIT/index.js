// Número de decimales a los que aproximar
let roundPlaces = 2;

function calculateContext() {
    const operationMap = {
        "+": (a, b) => a + b,
        "-": (a, b) => a - b,
        "\\times": (a, b) => a * b,
        "\\div": (a, b) => a / b,
        "\\% \\text{ de }": (a, b) => (a / 100) * b,
    };
    const operationNameMap = {
        "+": "add",
        "-": "sub",
        "\\times": "mul",
        "\\div": "div",
        "\\% \\text{ de }": "percent"
    };

    const closureContext = { history: [], operator: {} };
    const { history, operator } = closureContext;

    function createOperatorFunction(operatorName, functionName) {
        const operatorImplementation = operationMap[operatorName];
        const noDetails = { label: undefined, unit: undefined };

        function symbolicPart(label, value, unitType) {
            return `${label === undefined ? (unitType === undefined ? value : `${value} \\text{ ${unitType} }`) : `\\text{ ${unitType} }` === undefined ? `\\text{ ${label} }` : `\\text{ ${label} ${unitType} }`}`;
        }

        function literalPart(literalValue, unitType) {
            return symbolicPart(undefined, literalValue, unitType);
        }

        function operatorFunction(
            a,
            b,
            { label: labelA, unit: unitA } = noDetails,
            { label: labelB, unit: unitB } = noDetails,
            { label: labelC, unit: unitC } = Object.assign({ label: undefined, unit: undefined }, { unit: unitA ?? unitB })
        ) {
            const scaleFactor = 10 ** roundPlaces;
            const functionResult = Math.round(operatorImplementation(a, b) * scaleFactor) / scaleFactor;
            const skipLabel = labelA === undefined && labelB === undefined && labelC === undefined;

            if (!skipLabel)
                history.push(`${symbolicPart(labelA, a, unitA)} ${operatorName} ${symbolicPart(labelB, b, unitB)} = ${symbolicPart(labelC, functionResult, unitC)} = ${literalPart(a, unitA)} ${operatorName} ${literalPart(b, unitB)} = ${literalPart(functionResult, unitC)}`);
            else
                history.push(`${literalPart(a, unitA)} ${operatorName} ${literalPart(b, unitB)} = ${literalPart(functionResult, unitC)}`);

            return functionResult;
        }

        return operator[operatorFunction.name = functionName] = operatorFunction;
    }

    Object.keys(operationMap).forEach(operatorName => createOperatorFunction(operatorName, operationNameMap[operatorName]));
    return closureContext;
}

// --- LÓGICA DE INCAPACIDAD TEMPORAL (IT) ---
function calcularPrestacionIT() {
    const resultadoDiv = document.getElementById('resultadoIT');
    const tipoSeleccionado = document.querySelector('input[name="tipo"]:checked');

    function renderErrorMessage(messageContext, lawReference = undefined) {
        return lawReference
            ? `<div class="console-error"><span>✗ ${messageContext}</span><span class="legal">${lawReference}</span></div>`
            : `<div class="console-error">✗ ${messageContext}</div>`;
    }

    if (!tipoSeleccionado) {
        resultadoDiv.innerHTML = renderErrorMessage("Selecciona el tipo de contingencia.");
        MathJax.typesetPromise();
        return;
    }

    const tipo = tipoSeleccionado.value;
    let baseReguladora, diasTotal;
    const tipoDias = { unit: "días" };
    const tipoEuro = { unit: "€" };
    const tipoEuroDía = { unit: "€/día" };

    let { history, operator: { add, sub, mul, div, percent } } = calculateContext();

    const legalNotes = {
        a165: "LGSS Art. 165. Condiciones del derecho a las prestaciones.",
        a172: "LGSS Art. 172. Beneficiarios.",
        a173: "LGSS Art. 173. Nacimiento y duración del derecho al subsidio."
    };

    function showFormula() {
        if (tipo === 'comunes')
            return "$$\\text{BRCC} = {\\text{BCCC (mes anterior a la baja)}\\over \\text{Número de días cotizados}}$$";
        else
            return "$$\\text{BRCP} = {\\text{BCCC (mes anterior a la baja sin horas)}\\over \\text{Número de días cotizados}}+{\\text{Horas extra año natural anterior}\\over365}$$";
    }

    if (tipo === 'comunes') {
        if (!document.getElementById('alta').checked) {
            resultadoDiv.innerHTML = renderErrorMessage("No tiene derecho al subsidio: la persona no está afiliada...", legalNotes.a165);
            MathJax.typesetPromise(); return;
        }
        if (!document.getElementById('cotiza').checked) {
            resultadoDiv.innerHTML = renderErrorMessage("No tiene derecho al subsidio: no acredita 180 días...", legalNotes.a172);
            MathJax.typesetPromise(); return;
        }

        const baseCCC = parseFloat(document.getElementById('bccc').value);
        const diasMes = parseInt(document.getElementById('dias').value);
        diasTotal = parseInt(document.getElementById('total').value);

        if (isNaN(baseCCC) || isNaN(diasMes) || isNaN(diasTotal) || baseCCC <= 0 || diasMes <= 0 || diasTotal <= 0) {
            resultadoDiv.innerHTML = renderErrorMessage("Datos no ingresados o incorrectos.");
            MathJax.typesetPromise(); return;
        }
        baseReguladora = div(baseCCC, diasMes, tipoEuro, tipoDias, tipoEuroDía);

    } else {
        const bccp = parseFloat(document.getElementById('bccp').value);
        const horasExtra = parseFloat(document.getElementById('horas-extra').value);
        const diasMes = parseInt(document.getElementById('dias-prof').value);
        diasTotal = parseInt(document.getElementById('total-prof').value);

        if (isNaN(bccp) || isNaN(horasExtra) || isNaN(diasMes) || isNaN(diasTotal) || bccp <= 0 || horasExtra < 0 || diasMes <= 0 || diasTotal <= 0) {
            resultadoDiv.innerHTML = renderErrorMessage("Datos no ingresados o incorrectos.");
            MathJax.typesetPromise(); return;
        }

        baseReguladora = add(
            div(bccp, diasMes, tipoEuro, tipoDias, tipoEuroDía),
            div(horasExtra, 365, tipoEuro, tipoDias, tipoEuroDía),
            tipoEuroDía, tipoEuroDía
        );
    }

    let resultado = 0;
    if (tipo === 'comunes') {
        if (diasTotal < 4) {
            resultadoDiv.innerHTML = renderErrorMessage("El subsidio no aplica para períodos inferiores a 4 días.", legalNotes.a173);
            MathJax.typesetPromise(); return;
        } else if (diasTotal < 21) {
            resultado = mul(sub(diasTotal, 3, tipoDias, tipoDias), percent(60, baseReguladora, undefined, tipoEuroDía), tipoDias, tipoEuroDía, tipoEuro);
        } else {
            resultado = add(
                mul(17, percent(60, baseReguladora, undefined, tipoEuroDía), tipoDias, tipoEuroDía, tipoEuro),
                mul(sub(diasTotal, 20, tipoDias, tipoDias), percent(75, baseReguladora, undefined, tipoEuroDía), tipoDias, tipoEuroDía, tipoEuro),
                tipoEuro, tipoEuro
            );
        }
    } else {
        if (diasTotal < 2) {
            resultadoDiv.innerHTML = renderErrorMessage("El día del accidente corre a cargo del empresario...", legalNotes.a173);
            MathJax.typesetPromise(); return;
        }
        resultado = mul(sub(diasTotal, 1, tipoDias, tipoDias), percent(75, baseReguladora, undefined, tipoEuroDía), tipoDias, tipoEuroDía, tipoEuro);
    }

    const message = `La cuantía del subsidio por IT es de ${resultado.toFixed(2)} €`;
    renderOutput(history, showFormula(), message, [legalNotes.a165, legalNotes.a173]);
}

// --- LÓGICA DE DESEMPLEO ---
function calcularPrestacionDesempleo() {
    const resultadoDiv = document.getElementById('resultadoIT');
    const sumaBCCP = parseFloat(document.getElementById('suma-bccp').value);
    const diasCotizados = parseInt(document.getElementById('dias-cotizados').value);
    const hijos = parseInt(document.getElementById('hijos').value);

    function renderErrorMessage(m, l) {
        return l ? `<div class="console-error"><span>✗ ${m}</span><span class="legal">${l}</span></div>` : `<div class="console-error">✗ ${m}</div>`;
    }

    const legalNotes = {
        a266: "LGSS Art. 266. Requisitos para el derecho.",
        a269: "LGSS Art. 269. Duración de la prestación.",
        a270: "LGSS Art. 270. Cuantía de la prestación."
    };

    if (isNaN(sumaBCCP) || isNaN(diasCotizados) || isNaN(hijos) || sumaBCCP <= 0 || diasCotizados < 0) {
        resultadoDiv.innerHTML = renderErrorMessage("Datos incorrectos."); MathJax.typesetPromise(); return;
    }

    if (diasCotizados < 360) {
        resultadoDiv.innerHTML = renderErrorMessage("No acredita 360 días cotizados.", legalNotes.a266);
        MathJax.typesetPromise(); return;
    }

    let { history, operator: { div, percent } } = calculateContext();
    const tipoDias = { unit: "días" }, tipoEuro = { unit: "€" }, tipoEuroDia = { unit: "€/día" };

    const getDuration = (d) => {
        if (d >= 2160) return 720; if (d >= 1980) return 660; if (d >= 1800) return 600;
        if (d >= 1620) return 540; if (d >= 1440) return 480; if (d >= 1260) return 420;
        if (d >= 1080) return 360; if (d >= 900) return 300; if (d >= 720) return 240;
        if (d >= 540) return 180; if (d >= 360) return 120; return 0;
    };

    const duracion = getDuration(diasCotizados);
    const br = div(sumaBCCP, 180, tipoEuro, tipoDias, tipoEuroDia);

    // IPREM 2026: 600€ + 1/6 pagas = 700€/mes -> 23.33€/día
    const ipremRef = 700 / 30;
    const minD = (hijos === 0 ? 80 : 107) / 100 * ipremRef;
    const maxD = (hijos === 0 ? 175 : hijos === 1 ? 200 : 225) / 100 * ipremRef;

    const f1 = Math.max(minD, Math.min(maxD, percent(70, br, undefined, tipoEuroDia)));
    const f2 = Math.max(minD, Math.min(maxD, percent(60, br, undefined, tipoEuroDia)));

    let stepsHTML = '<ul>';
    history.forEach(p => stepsHTML += `<li>$$${p}$$</li>`);
    stepsHTML += `<li style="margin-top:0.8rem; opacity:0.6; font-size:0.8rem; text-align: center;">Topes: Mín ${minD.toFixed(2)} €/día | Máx: ${maxD.toFixed(2)} €/día</li></ul>`

    resultadoDiv.innerHTML = `
        <div class="console-cols">
            <div class="console-col-left">${stepsHTML}</div>
            <div class="console-col-right">
                <p>$$\\text{BR} = \\frac{\\sum \\text{BCCP (últimos 180 días sin horas extra)}}{180}$$</p>
                <div class="console-final">
                    $$ \\rightarrow \\text{Duración: ${duracion} días} $$
                    $$ \\rightarrow \\text{Días 1-180: ${f1.toFixed(2)} €/día} $$
                    ${duracion > 180 ? `$$ \\rightarrow \\text{Días 181-${duracion}: ${f2.toFixed(2)} €/día} $$` : ''}
                </div>
                <div class="console-legal"><p>$$ \\textit{ ${legalNotes.a269} } $$</p><p>$$ \\textit{ ${legalNotes.a270} } $$</p></div>
            </div>
        </div>`;
    MathJax.typesetPromise();
}

// --- UTILIDADES ---
function renderOutput(history, formula, message, laws) {
    const resultadoDiv = document.getElementById('resultadoIT');
    let stepsHTML = '<ul>';
    history.forEach(paso => { stepsHTML += `<li>$$${paso}$$</li>`; });
    stepsHTML += '</ul>';

    resultadoDiv.innerHTML = `
        <div class="console-cols">
            <div class="console-col-left">${stepsHTML}</div>
            <div class="console-col-right">
                <p>${formula}</p>
                <div class="console-final">$$ \\rightarrow \\text{ ${message} } $$</div>
                <div class="console-legal">${laws.map(l => `<p>$$ \\textit{ ${l} } $$</p>`).join('')}</div>
            </div>
        </div>`;
    MathJax.typesetPromise();
}

function cleanIT() {
    ['bccc', 'dias', 'total', 'bccp', 'horas-extra', 'dias-prof', 'total-prof'].forEach(id => document.getElementById(id).value = '');
    document.querySelectorAll('input[name="tipo"]').forEach(r => r.checked = false);
    document.getElementById('alta').checked = false;
    document.getElementById('cotiza').checked = false;
    document.getElementById('resultadoIT').innerHTML = '';
}

function cleanDesempleo() {
    ['suma-bccp', 'dias-cotizados', 'hijos'].forEach(id => document.getElementById(id).value = id === 'hijos' ? '0' : '');
    document.getElementById('resultadoIT').innerHTML = '';
}

// Manejo de visibilidad IT
document.querySelectorAll('input[name="tipo"]').forEach(radio => {
    radio.addEventListener('change', () => {
        const isComun = radio.value === 'comunes';
        document.getElementById('datos-comunes').style.display = isComun ? 'block' : 'none';
        document.getElementById('datos-profesionales').style.display = isComun ? 'none' : 'block';
        document.getElementById('requisito-comunes').style.display = isComun ? 'block' : 'none';
    });
});