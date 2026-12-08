/**
 * REPORTE FINANCIERO - Actividad de Aire Libre
 * Ingresos (cuotas de participantes), egresos (ítems planificados comprados
 * + compras directas) y saldo de caja. Los cálculos están documentados en
 * AIRE_LIBRE_CALCULOS_FINANCIEROS.md.
 *
 * @react-pdf/renderer - No soporta emojis, usar texto plano.
 */

import React from 'react';
import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { Style } from '@react-pdf/types';
import { AnexoHeader } from './AnexoHeader';
import { anexoStyles, colors } from './anexoPdfStyles';
import { ReporteFinancieroData, ReporteFinancieroItem } from '../../../types/anexoTypes';

interface ReporteFinancieroTemplateProps {
  data: ReporteFinancieroData;
}

interface Columna {
  label: string;
  width: string;
  align?: 'left' | 'right' | 'center';
}

const formatMonto = (valor: number) => `S/ ${Number(valor || 0).toFixed(2)}`;

const formatDiferencia = (valor: number) =>
  valor === 0 ? '—' : `${valor > 0 ? '+' : '-'}${formatMonto(Math.abs(valor))}`;

// Tablas sin borde exterior: cada fila lleva sus propios bordes, así al
// partirse entre páginas la tabla queda cerrada en ambas hojas, y el
// encabezado (fixed) se repite en cada página que ocupa la tabla.
const tablaStyles = StyleSheet.create({
  tabla: {
    width: '100%',
    marginBottom: 10,
  },
  fila: {
    flexDirection: 'row',
    minHeight: 20,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.dark,
  },
  filaEncabezado: {
    borderTopWidth: 1,
    minHeight: 22,
  },
  vacio: {
    padding: 6,
    fontSize: 8,
    fontStyle: 'italic',
  },
});

function Tabla({
  columnas,
  filas,
  total,
  vacio,
}: {
  columnas: Columna[];
  filas: string[][];
  total?: string[];
  vacio: string;
}) {
  const ultima = columnas.length - 1;
  const celda = (valor: string, i: number, extra: Style = {}, negrita = false) => (
    <View
      key={i}
      style={[
        i === ultima ? anexoStyles.valueCellLast : anexoStyles.dataTableCell,
        { width: columnas[i].width },
        extra,
      ]}
    >
      <Text style={[{ textAlign: columnas[i].align || 'left' }, negrita ? anexoStyles.textBold : {}]}>{valor}</Text>
    </View>
  );

  return (
    <View style={tablaStyles.tabla}>
      <View style={[tablaStyles.fila, tablaStyles.filaEncabezado]} fixed>
        {columnas.map((c, i) => (
          <View
            key={c.label}
            style={[anexoStyles.dataTableHeaderCell, { width: c.width }, i === ultima ? { borderRightWidth: 0 } : {}]}
          >
            <Text>{c.label}</Text>
          </View>
        ))}
      </View>
      {filas.map((fila, r) => (
        <View key={r} wrap={false} style={tablaStyles.fila}>
          {fila.map((valor, i) => celda(valor, i))}
        </View>
      ))}
      {filas.length === 0 && (
        <View style={tablaStyles.fila}>
          <Text style={tablaStyles.vacio}>{vacio}</Text>
        </View>
      )}
      {total && filas.length > 0 && (
        <View style={[tablaStyles.fila, { backgroundColor: colors.light }]} wrap={false}>
          {total.map((valor, i) => celda(valor, i, { backgroundColor: colors.light }, true))}
        </View>
      )}
    </View>
  );
}

function filaResumen(label: string, valor: string, opciones: { color?: string; destacado?: boolean; ultima?: boolean } = {}) {
  return (
    <View style={opciones.ultima ? anexoStyles.tableRowLast : anexoStyles.tableRow} key={label}>
      <View style={[anexoStyles.labelCell, { width: '60%' }]}>
        <Text>{label}</Text>
      </View>
      <View style={[anexoStyles.valueCellLast, { width: '40%' }]}>
        <Text
          style={[
            { textAlign: 'right', color: opciones.color || colors.dark },
            opciones.destacado ? { fontFamily: 'Helvetica-Bold', fontSize: 10 } : {},
          ]}
        >
          {valor}
        </Text>
      </View>
    </View>
  );
}

const COLS_INGRESOS: Columna[] = [
  { label: '#', width: '6%', align: 'center' },
  { label: 'Participante', width: '52%' },
  { label: 'Cuota', width: '14%', align: 'right' },
  { label: 'Pagado', width: '14%', align: 'right' },
  { label: 'Pendiente', width: '14%', align: 'right' },
];

const COLS_CATEGORIAS: Columna[] = [
  { label: 'Categoría', width: '40%' },
  { label: 'Estimado', width: '20%', align: 'right' },
  { label: 'Gastado', width: '20%', align: 'right' },
  { label: 'Diferencia', width: '20%', align: 'right' },
];

const COLS_ITEMS: Columna[] = [
  { label: 'Categoría', width: '13%' },
  { label: 'Origen', width: '14%' },
  { label: 'Concepto', width: '22%' },
  { label: 'Cant.', width: '9%', align: 'right' },
  { label: 'P. Unit.', width: '10%', align: 'right' },
  { label: 'Estimado', width: '10%', align: 'right' },
  { label: 'Gastado', width: '10%', align: 'right' },
  { label: 'Proveedor', width: '12%' },
];

const COLS_COMPRAS: Columna[] = [
  { label: 'Fecha', width: '12%' },
  { label: 'Concepto', width: '28%' },
  { label: 'Categoría', width: '14%' },
  { label: 'Proveedor', width: '16%' },
  { label: 'Comprobante', width: '17%' },
  { label: 'Monto', width: '13%', align: 'right' },
];

const COLS_PENDIENTES: Columna[] = [
  { label: 'Categoría', width: '18%' },
  { label: 'Origen', width: '20%' },
  { label: 'Concepto', width: '35%' },
  { label: 'Cant.', width: '12%', align: 'right' },
  { label: 'Estimado', width: '15%', align: 'right' },
];

const COLS_DONACION_GASTOS: Columna[] = [
  { label: 'Fecha', width: '18%' },
  { label: 'Gasto financiado', width: '57%' },
  { label: 'Monto aplicado', width: '25%', align: 'right' },
];

const COLS_APORTES: Columna[] = [
  { label: 'Ítem', width: '26%' },
  { label: 'Sección', width: '20%' },
  { label: 'Aportante', width: '18%' },
  { label: 'Modalidad', width: '14%' },
  { label: 'Cant.', width: '10%', align: 'right' },
  { label: 'Valor ref.', width: '12%', align: 'right' },
];

const cantidad = (item: ReporteFinancieroItem) =>
  `${Number(item.cantidad || 0)}${item.unidad ? ` ${item.unidad}` : ''}`;

const sumar = <T,>(lista: T[], fn: (x: T) => number) => lista.reduce((acc, x) => acc + (fn(x) || 0), 0);

export const ReporteFinancieroTemplate: React.FC<ReporteFinancieroTemplateProps> = ({ data }) => {
  const rangoFechas = data.fechaInicio === data.fechaFin
    ? data.fechaInicio
    : `${data.fechaInicio} - ${data.fechaFin}`;

  const pendienteCobro = Math.max(data.cuotasEsperadas - data.recaudado, 0);
  const diferenciaPlan = data.totalGastado - data.totalEstimado;
  const capital = data.capital ?? 0;
  const devoluciones = data.devoluciones ?? 0;
  const porDevolver = data.porDevolver ?? 0;
  // Mismo cálculo que la caja de la actividad (api_obtener_caja_actividad)
  const ajustesArqueo = data.ajustesArqueo ?? 0;
  const saldo = data.recaudado + capital - data.totalGastado - devoluciones + ajustesArqueo;
  const liq = data.liquidacion;
  const saldoProyectado = saldo - data.totalPendienteCompra;

  const colorSigno = (valor: number) => (valor >= 0 ? colors.success : colors.error);

  return (
    <Document>
      <Page size="A4" style={anexoStyles.page}>
        <AnexoHeader titulo="REPORTE FINANCIERO DE ACTIVIDAD" subtitulo={`Generado el ${data.fechaDocumento}`} />

        <View style={anexoStyles.table}>
          <View style={anexoStyles.tableRow}>
            <View style={[anexoStyles.labelCell, { width: '15%' }]}><Text>Actividad:</Text></View>
            <View style={[anexoStyles.valueCell, { width: '50%' }]}><Text>{data.nombreActividad}</Text></View>
            <View style={[anexoStyles.labelCell, { width: '12%' }]}><Text>Estado:</Text></View>
            <View style={[anexoStyles.valueCellLast, { width: '23%' }]}><Text>{data.estado}</Text></View>
          </View>
          <View style={anexoStyles.tableRow}>
            <View style={[anexoStyles.labelCell, { width: '15%' }]}><Text>Lugar:</Text></View>
            <View style={[anexoStyles.valueCell, { width: '50%' }]}><Text>{data.lugar || '—'}</Text></View>
            <View style={[anexoStyles.labelCell, { width: '12%' }]}><Text>Fecha:</Text></View>
            <View style={[anexoStyles.valueCellLast, { width: '23%' }]}><Text>{rangoFechas}</Text></View>
          </View>
          <View style={anexoStyles.tableRowLast}>
            <View style={[anexoStyles.labelCell, { width: '15%' }]}><Text>Participantes:</Text></View>
            <View style={[anexoStyles.valueCell, { width: '50%' }]}><Text>{data.ingresos.length}</Text></View>
            <View style={[anexoStyles.labelCell, { width: '12%' }]}><Text>Cuota:</Text></View>
            <View style={[anexoStyles.valueCellLast, { width: '23%' }]}><Text>{formatMonto(data.costoPorParticipante)}</Text></View>
          </View>
        </View>

        {/* Resumen */}
        <Text style={anexoStyles.sectionBanner} minPresenceAhead={70}>RESUMEN</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={[anexoStyles.table, { width: '50%' }]}>
            {filaResumen('Cuotas esperadas', formatMonto(data.cuotasEsperadas))}
            {filaResumen('Recaudado (cuotas)', formatMonto(data.recaudado), { color: colors.success })}
            {capital > 0 && filaResumen('Capital (adelantos, préstamos, donaciones)', formatMonto(capital), { color: colors.success })}
            {filaResumen('Pendiente de cobro', formatMonto(pendienteCobro), {
              color: pendienteCobro > 0 ? colors.warning : colors.dark,
              ultima: true,
            })}
          </View>
          <View style={[anexoStyles.table, { width: '50%' }]}>
            {filaResumen('Presupuesto estimado', formatMonto(data.totalEstimado))}
            {filaResumen('Total gastado', formatMonto(data.totalGastado))}
            {data.totalPendienteCompra > 0
              // Con compras pendientes, la diferencia no es ahorro: es estimado aún sin ejecutar
              ? filaResumen('Estimado por ejecutar', formatMonto(Math.max(-diferenciaPlan, 0)), { ultima: true })
              : filaResumen(
                diferenciaPlan > 0 ? 'Sobrecosto vs estimado' : 'Ahorro vs estimado',
                diferenciaPlan === 0 ? '—' : formatMonto(Math.abs(diferenciaPlan)),
                { color: diferenciaPlan > 0 ? colors.error : diferenciaPlan < 0 ? colors.success : colors.dark, ultima: true },
              )}
          </View>
        </View>
        <View style={anexoStyles.table}>
          {devoluciones > 0 && filaResumen('Devuelto de adelantos y préstamos', formatMonto(devoluciones))}
          {ajustesArqueo !== 0 && filaResumen(
            ajustesArqueo > 0 ? 'Sobrante de arqueo (suma al saldo)' : 'Faltante de arqueo (resta del saldo)',
            formatMonto(Math.abs(ajustesArqueo)),
            { color: colorSigno(ajustesArqueo) },
          )}
          {filaResumen(
            saldo >= 0 ? 'SALDO A FAVOR (Ingresos - Gastos - Devoluciones)' : 'SALDO EN CONTRA (Ingresos - Gastos - Devoluciones)',
            formatMonto(Math.abs(saldo)),
            { color: colorSigno(saldo), destacado: true, ultima: data.totalPendienteCompra === 0 && porDevolver === 0 },
          )}
          {porDevolver > 0 && filaResumen('Por devolver (adelantos y préstamos)', formatMonto(porDevolver), {
            color: colors.warning, ultima: data.totalPendienteCompra === 0,
          })}
          {data.totalPendienteCompra > 0 && filaResumen('Pendiente por comprar (estimado)', formatMonto(data.totalPendienteCompra))}
          {data.totalPendienteCompra > 0 && filaResumen(
            'Saldo proyectado (si se compra lo pendiente)',
            `${saldoProyectado < 0 ? '-' : ''}${formatMonto(Math.abs(saldoProyectado))}`,
            { color: colorSigno(saldoProyectado), ultima: true },
          )}
        </View>
        {liq && (
          <Text style={{ fontSize: 8, marginTop: 4 }}>
            {`Actividad liquidada el ${liq.fecha}${liq.por ? ` por ${liq.por}` : ''}. Arqueo: contado ${formatMonto(liq.saldoContado)} `
              + `frente a ${formatMonto(liq.saldoSistema)} del sistema (`
              + (liq.diferencia === 0 ? 'cuadra' : `${liq.diferencia > 0 ? 'sobrante' : 'faltante'} de ${formatMonto(Math.abs(liq.diferencia))}`)
              + ').'
              + (liq.observacion ? ` Observación: ${liq.observacion}.` : '')
              + (liq.destinoSaldo ? ` Destino del saldo: ${liq.destinoSaldo}.` : '')}
          </Text>
        )}

        {/* Egresos por categoría */}
        <Text style={anexoStyles.sectionBanner} minPresenceAhead={70}>EGRESOS POR CATEGORÍA</Text>
        <Tabla
          columnas={COLS_CATEGORIAS}
          vacio="Sin egresos registrados"
          filas={data.categorias.map((c) => [
            c.categoria,
            formatMonto(c.estimado),
            formatMonto(c.real),
            c.estimado === 0 && c.real > 0 ? 'Sin presupuesto' : formatDiferencia(c.real - c.estimado),
          ])}
          total={[
            'TOTAL',
            formatMonto(sumar(data.categorias, (c) => c.estimado)),
            formatMonto(sumar(data.categorias, (c) => c.real)),
            formatDiferencia(sumar(data.categorias, (c) => c.real - c.estimado)),
          ]}
        />

        {/* Ingresos */}
        <Text style={anexoStyles.sectionBanner} minPresenceAhead={70}>INGRESOS - CUOTAS DE PARTICIPANTES</Text>
        <Tabla
          columnas={COLS_INGRESOS}
          vacio="Sin participantes inscritos"
          filas={data.ingresos.map((p, i) => [
            String(i + 1),
            p.nombre,
            formatMonto(p.cuota),
            formatMonto(p.pagado),
            formatMonto(Math.max(p.cuota - p.pagado, 0)),
          ])}
          total={[
            '',
            'TOTAL',
            formatMonto(sumar(data.ingresos, (p) => p.cuota)),
            formatMonto(sumar(data.ingresos, (p) => p.pagado)),
            formatMonto(sumar(data.ingresos, (p) => Math.max(p.cuota - p.pagado, 0))),
          ]}
        />

        {/* Egresos: ítems planificados comprados */}
        <Text style={anexoStyles.sectionBanner} minPresenceAhead={70}>EGRESOS - ÍTEMS PLANIFICADOS COMPRADOS (MENÚ, MATERIALES, LOGÍSTICA)</Text>
        <Tabla
          columnas={COLS_ITEMS}
          vacio="Sin ítems planificados comprados"
          filas={data.itemsComprados.map((it) => [
            it.categoria,
            it.origen || '—',
            it.concepto,
            cantidad(it),
            formatMonto(it.precioUnitario),
            formatMonto(it.subtotalEstimado),
            formatMonto(it.subtotalReal),
            it.proveedor || '—',
          ])}
          total={[
            'TOTAL', '', '', '', '',
            formatMonto(sumar(data.itemsComprados, (it) => it.subtotalEstimado)),
            formatMonto(sumar(data.itemsComprados, (it) => it.subtotalReal)),
            '',
          ]}
        />

        {/* Egresos: compras directas */}
        <Text style={anexoStyles.sectionBanner} minPresenceAhead={70}>EGRESOS - COMPRAS DIRECTAS</Text>
        <Tabla
          columnas={COLS_COMPRAS}
          vacio="Sin compras directas registradas"
          filas={data.comprasDirectas.map((c) => [
            c.fecha,
            c.concepto,
            c.categoria || '—',
            c.proveedor || '—',
            c.comprobante || '—',
            formatMonto(c.monto),
          ])}
          total={['TOTAL', '', '', '', '', formatMonto(sumar(data.comprasDirectas, (c) => c.monto))]}
        />

        {/* Costo real: desembolso + aportes en especie (cuenta de memoria, no mueve la caja) */}
        {data.costoReal && (
          <>
            <Text style={anexoStyles.sectionBanner} minPresenceAhead={70}>COSTO REAL DE LA ACTIVIDAD</Text>
            <View style={anexoStyles.table}>
              {filaResumen('Desembolso (gastos pagados con la caja)', formatMonto(data.costoReal.desembolso))}
              {filaResumen('Aportes en especie valorizados (donados o prestados)', formatMonto(data.costoReal.especie))}
              {filaResumen('COSTO REAL', formatMonto(data.costoReal.total), {
                destacado: true, ultima: data.costoReal.porParticipante === null,
              })}
              {data.costoReal.porParticipante !== null && filaResumen(
                `Costo real por participante (${data.costoReal.participantes})`,
                formatMonto(data.costoReal.porParticipante),
                { ultima: true },
              )}
            </View>
            {data.costoReal.sinValorizar > 0 && (
              <Text style={tablaStyles.vacio}>
                {data.costoReal.sinValorizar} aporte(s) sin valorizar: el costo real está subestimado.
              </Text>
            )}
          </>
        )}

        {/* Donaciones con destino: rendición al donante */}
        {(data.donacionesConDestino ?? []).map((d, i) => (
          <React.Fragment key={`donacion-${i}`}>
            <Text style={anexoStyles.sectionBanner} minPresenceAhead={70}>
              {`DONACIÓN CON DESTINO: ${d.concepto}${d.donante ? ` (${d.donante})` : ''}`}
            </Text>
            <View style={anexoStyles.table}>
              {filaResumen('Destino', d.destino)}
              {filaResumen('Recibido', formatMonto(d.monto))}
              {filaResumen('Aplicado a gastos', formatMonto(d.aplicado))}
              {filaResumen('Por aplicar', formatMonto(d.porAplicar), {
                color: d.porAplicar > 0 ? colors.warning : colors.dark, ultima: true,
              })}
            </View>
            <Tabla
              columnas={COLS_DONACION_GASTOS}
              vacio="Aún no se aplicaron gastos a esta donación"
              filas={d.gastos.map((g) => [g.fecha, g.concepto, formatMonto(g.monto)])}
              total={['', 'TOTAL APLICADO', formatMonto(sumar(d.gastos, (g) => g.monto))]}
            />
          </React.Fragment>
        ))}

        {/* Aportes en especie */}
        {(data.aportesEspecie ?? []).length > 0 && (
          <>
            <Text style={anexoStyles.sectionBanner} minPresenceAhead={70}>APORTES EN ESPECIE (NO MOVIERON LA CAJA)</Text>
            <Tabla
              columnas={COLS_APORTES}
              vacio=""
              filas={data.aportesEspecie!.map((a) => [
                a.concepto,
                a.seccion,
                a.aportante || '—',
                a.modalidad,
                a.cantidad,
                a.valorTotal !== null ? formatMonto(a.valorTotal) : 'Sin valorizar',
              ])}
              total={['TOTAL', '', '', '', '', formatMonto(sumar(data.aportesEspecie!, (a) => a.valorTotal ?? 0))]}
            />
          </>
        )}

        {/* Pendientes */}
        {data.itemsPendientes.length > 0 && (
          <>
            <Text style={anexoStyles.sectionBanner} minPresenceAhead={70}>PENDIENTES POR COMPRAR</Text>
            <Tabla
              columnas={COLS_PENDIENTES}
              vacio=""
              filas={data.itemsPendientes.map((it) => [
                it.categoria,
                it.origen || '—',
                it.concepto,
                cantidad(it),
                formatMonto(it.subtotalEstimado),
              ])}
              total={['TOTAL', '', '', '', formatMonto(data.totalPendienteCompra)]}
            />
          </>
        )}

        {/* Firmas */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: 40 }} wrap={false}>
          <View style={{ alignItems: 'center' }}>
            <View style={[anexoStyles.firmaLinea, { width: 200 }]} />
            <Text style={anexoStyles.text}>Responsable de la actividad</Text>
          </View>
          <View style={{ alignItems: 'center' }}>
            <View style={[anexoStyles.firmaLinea, { width: 200 }]} />
            <Text style={anexoStyles.text}>Tesorería del Grupo</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
};
