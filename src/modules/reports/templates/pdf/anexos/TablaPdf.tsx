/**
 * Tabla de datos para los PDF de Aire Libre (Reporte Financiero, Expediente).
 * Sin borde exterior: cada fila lleva sus bordes, así al partirse entre
 * páginas queda cerrada en ambas hojas y el encabezado (fixed) se repite.
 *
 * @react-pdf/renderer - No soporta emojis, usar texto plano.
 */

import { StyleSheet, Text, View } from '@react-pdf/renderer';
import type { Style } from '@react-pdf/types';
import { anexoStyles, colors } from './anexoPdfStyles';

export interface Columna {
  label: string;
  width: string;
  align?: 'left' | 'right' | 'center';
}

export const tablaStyles = StyleSheet.create({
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

export function Tabla({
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
            key={i}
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
