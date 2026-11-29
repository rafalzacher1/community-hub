import React from "react";

const thClass = "py-3.5 text-sm font-semibold text-gray-900";
const thClassLeft = "pl-4 pr-3 text-left sm:pl-0";
const thClassRight = "pl-3 pr-4 text-right sm:pr-0";
const tdBase = "whitespace-nowrap py-4 text-sm";
const tdLeft = "pl-4 pr-3 text-left sm:pl-0";
const tdRight = "pl-3 pr-4 text-right sm:pr-0";

export type DataTableColumn = {
  key: string;
  header: string;
  align?: "left" | "right";
  width?: string;
};

type DataTableProps<T> = {
  columns: DataTableColumn[];
  data: T[];
  emptyMessage?: string;
  getRowKey: (item: T) => string | number;
  renderRow: (item: T) => React.ReactNode;
};

export default function DataTable<T>({
  columns,
  data,
  emptyMessage = "There is no data to display.",
  getRowKey,
  renderRow,
}: DataTableProps<T>) {
  const colCount = columns.length;
  const defaultWidth = `${100 / colCount}%`;

  return (
    <div className="-mx-4 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
      <div className="inline-block min-w-full py-2 align-middle sm:px-6 lg:px-8">
        <table className="min-w-full divide-y divide-gray-300" style={{ tableLayout: "fixed" }}>
          <colgroup>
            {columns.map((col) => (
              <col key={col.key} style={{ width: col.width ?? defaultWidth }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={
                    col.align === "right"
                      ? `${thClass} ${thClassRight}`
                      : `${thClass} ${thClassLeft}`
                  }
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {data.length === 0 ? (
              <tr>
                <td
                  colSpan={colCount}
                  className="py-12 text-center text-sm text-gray-500"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((item) => (
                <tr key={getRowKey(item)}>{renderRow(item)}</tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export { thClass, thClassLeft, thClassRight, tdBase, tdLeft, tdRight };