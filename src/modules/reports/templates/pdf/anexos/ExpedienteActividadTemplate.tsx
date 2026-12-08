/**
 * EXPEDIENTE COMPLETO - Actividad de Aire Libre
 * Todas las pestañas de la actividad (Resumen, Programa, Participantes,
 * Patrullas, Sub Campos, Finanzas, Menú, Logística, Inventario, Puntajes,
 * Reportes) con todos sus valores. Los datos llegan ya convertidos a texto
 * desde `expedienteActividadService.ts`: aquí solo se dibujan.
 *
 * A4 horizontal: las tablas de participantes, logística e inventario son anchas.
 *
 * @react-pdf/renderer - No soporta emojis, usar texto plano.
 */

import React from 'react';
import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { AnexoHeader } from './AnexoHeader';
import { Tabla } from './TablaPdf';
import { anexoStyles, colors } from './anexoPdfStyles';
import type { ExpedienteActividadData, ExpedienteBloque } from '../../../types/anexoTypes';

const estilos = StyleSheet.create({
  page: { ...anexoStyles.page, paddingBottom: 40, fontSize: 7 },
  subtitulo: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 9,
    color: colors.primary,
    marginTop: 4,
    marginBottom: 4,
  },
  texto: { fontSize: 8, lineHeight: 1.4, marginBottom: 8 },
  aviso: { fontSize: 8, fontStyle: 'italic', color: colors.gray, marginBottom: 8 },
  campos: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderLeftWidth: 1, borderColor: colors.dark, marginBottom: 10 },
  campo: { width: '33.33%', flexDirection: 'row', borderRightWidth: 1, borderBottomWidth: 1, borderColor: colors.dark },
  campoLabel: { width: '42%', backgroundColor: colors.light, padding: 3, fontFamily: 'Helvetica-Bold', fontSize: 7 },
  campoValor: { width: '58%', padding: 3, fontSize: 7 },
  pie: { position: 'absolute', bottom: 18, left: 30, right: 30, fontSize: 7, color: colors.gray, flexDirection: 'row', justifyContent: 'space-between' },
});

function Bloque({ bloque }: { bloque: ExpedienteBloque }) {
  switch (bloque.tipo) {
    case 'campos':
      return (
        <View>
          {bloque.titulo ? <Text style={estilos.subtitulo} minPresenceAhead={40}>{bloque.titulo}</Text> : null}
          <View style={estilos.campos}>
            {bloque.campos.map(([label, valor], i) => (
              <View key={i} style={estilos.campo} wrap={false}>
                <Text style={estilos.campoLabel}>{label}</Text>
                <Text style={estilos.campoValor}>{valor || '—'}</Text>
              </View>
            ))}
          </View>
        </View>
      );
    case 'texto':
      return (
        <View>
          <Text style={estilos.subtitulo} minPresenceAhead={30}>{bloque.titulo}</Text>
          <Text style={estilos.texto}>{bloque.texto || '—'}</Text>
        </View>
      );
    case 'tabla':
      return (
        <View>
          {bloque.titulo ? <Text style={estilos.subtitulo} minPresenceAhead={60}>{bloque.titulo}</Text> : null}
          <Tabla columnas={bloque.columnas} filas={bloque.filas} total={bloque.total} vacio={bloque.vacio || 'Sin registros'} />
        </View>
      );
    case 'aviso':
      return <Text style={estilos.aviso}>{bloque.texto}</Text>;
  }
}

export const ExpedienteActividadTemplate: React.FC<{ data: ExpedienteActividadData }> = ({ data }) => (
  <Document title={`Expediente - ${data.nombreActividad}`}>
    {data.secciones.map((seccion, s) => (
      <Page key={s} size="A4" orientation="landscape" style={estilos.page}>
        {s === 0 ? (
          <>
            <AnexoHeader titulo="EXPEDIENTE COMPLETO DE ACTIVIDAD" subtitulo={`Generado el ${data.fechaDocumento}`} />
            <View style={estilos.campos}>
              {([
                ['Actividad', data.nombreActividad],
                ['Código', data.codigo || '—'],
                ['Estado', data.estado],
                ['Fechas', data.fechas],
                ['Lugar', data.lugar || '—'],
                ['Secciones', data.secciones.map((x) => x.titulo).join(', ')],
              ] as [string, string][]).map(([label, valor]) => (
                <View key={label} style={estilos.campo}>
                  <Text style={estilos.campoLabel}>{label}</Text>
                  <Text style={estilos.campoValor}>{valor}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        <Text style={[anexoStyles.sectionBanner, { marginBottom: 8 }]}>{seccion.titulo}</Text>
        {seccion.bloques.map((bloque, b) => (
          <Bloque key={b} bloque={bloque} />
        ))}

        <View style={estilos.pie} fixed>
          <Text>{data.nombreActividad} · {seccion.titulo}</Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    ))}
  </Document>
);
