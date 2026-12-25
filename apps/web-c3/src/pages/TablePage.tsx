import { TablaEmergencias } from '../components/TablaEmergencias';

export const TablePage = () => {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="page-header flex flex-wrap items-center justify-between gap-3 border-b border-c3-border bg-c3-surface px-6 py-4">
        <h1 className="page-header__title m-0 text-xl font-extrabold tracking-tight text-c3-text" id="incidentes-heading">
          Registro de Incidentes
        </h1>
      </header>
      <div className="c3-page-scroll flex-1 overflow-y-auto p-6" role="region" aria-labelledby="incidentes-heading">
        <TablaEmergencias />
      </div>
    </div>
  );
};
