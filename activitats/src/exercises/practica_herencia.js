import { createExercise } from './createExercise'
import { fail, json2, ok, warn } from '../services/odooClient'

export const exercise = createExercise({
  slug: 'practica_herencia',
  specificFields: [ { key: 'modelName', label: 'Model per validar', type: 'text', placeholder: '' },],
  createTests: (values) => [
    {
      title: 'Model restaurant.comanda existeix',
      run: async () => {
        const data = await json2(values, 'restaurant.comanda', 'fields_get', {})
        return data ? ok('restaurant.comanda respon a fields_get.') : fail('No hi ha metadades de restaurant.comanda.')
      },
    },
    {
      title: 'Camp instruccions_lliurament a restaurant.comanda (herència classe)',
      run: async () => {
        const data = await json2(values, 'restaurant.comanda', 'fields_get', {})
        return 'instruccions_lliurament' in (data ?? {})
          ? ok('instruccions_lliurament existeix (herència de classe correcta).')
          : fail('No s\'ha detectat instruccions_lliurament — comprova _inherit sense _name.')
      },
    },
    {
      title: 'Model comanda.urgent existeix (herència prototip)',
      run: async () => {
        const data = await json2(values, 'comanda.urgent', 'fields_get', {})
        return data ? ok('comanda.urgent respon — herència prototip detectada.') : fail('No hi ha metadades de comanda.urgent.')
      },
    },
    {
      title: 'Camp recarrec_urgencia a comanda.urgent',
      run: async () => {
        const data = await json2(values, 'comanda.urgent', 'fields_get', {})
        return 'recarrec_urgencia' in (data ?? {})
          ? ok('recarrec_urgencia existeix a comanda.urgent.')
          : fail('No s\'ha detectat recarrec_urgencia a comanda.urgent.')
      },
    },
    {
      title: 'Camp regal_promocional a comanda.especial',
      run: async () => {
        const data = await json2(values, 'comanda.especial', 'fields_get', {})
        return 'regal_promocional' in (data ?? {})
          ? ok('regal_promocional existeix a comanda.especial.')
          : fail('No s\'ha detectat regal_promocional a comanda.especial.')
      },
    },
    {
      title: 'Vista formulari de restaurant.comanda heretada (instruccions_lliurament inserit)',
      run: async () => {
        const data = await json2(values, 'ir.ui.view', 'search_read', {
          domain: [['model', '=', 'restaurant.comanda'], ['type', '=', 'form'], ['inherit_id', '!=', false]],
          fields: ['name', 'arch'],
          limit: 5,
        })
        const views = Array.isArray(data) ? data : []
        const foundInstr = views.some((v) => (v.arch ?? '').includes('instruccions_lliurament'))
        return foundInstr
          ? ok('Vista formulari heretada amb instruccions_lliurament detectada.')
          : warn('No s\'ha detectat vista heretada per restaurant.comanda amb instruccions_lliurament — revisa la herència de vista.')
      },
    },
    {
      title: 'Vista llista de comanda.urgent sense herència (decoration-danger)',
      run: async () => {
        const data = await json2(values, 'ir.ui.view', 'search_read', {
          domain: [['model', '=', 'comanda.urgent'], ['type', '=', 'list']],
          fields: ['name', 'arch', 'inherit_id'],
          limit: 5,
        })
        const views = Array.isArray(data) ? data : []
        const ownView = views.some((v) => !v.inherit_id || v.inherit_id === false)
        const hasDanger = views.some((v) => (v.arch ?? '').includes('decoration-danger'))
        if (!ownView) return warn('No s\'ha detectat una vista de llista pròpia (sense herència) per a comanda.urgent.')
        return hasDanger
          ? ok('Vista de llista de comanda.urgent amb decoration-danger detectada.')
          : warn('Vista de llista trobada però no detecta decoration-danger — revisa la decoració de files.')
      },
    },
    {
      title: 'Acció comanda.urgent té view_ids especificats',
      run: async () => {
        const data = await json2(values, 'ir.actions.act_window', 'search_read', {
          domain: [['res_model', '=', 'comanda.urgent']],
          fields: ['name', 'view_ids'],
          limit: 3,
        })
        const actions = Array.isArray(data) ? data : []
        if (!actions.length) return warn('No s\'ha trobat cap acció de finestra per a comanda.urgent.')
        const hasViewIds = actions.some((a) => (a.view_ids && Array.isArray(a.view_ids) && a.view_ids.length > 0))
        return hasViewIds
          ? ok('Acció de comanda.urgent té view_ids especificats.')
          : warn('No s\'han detectat view_ids en l\'acció — revisa que estigui configurat correctament.')
      },
    },
    {
      title: 'Filtre de búsqueda per defecte (avui) a comanda.urgent',
      run: async () => {
        const data = await json2(values, 'ir.filters', 'search_read', {
          domain: [['model_id', '=', 'comanda.urgent']],
          fields: ['name', 'domain', 'is_default'],
          limit: 5,
        })
        const filters = Array.isArray(data) ? data : []
        const todayFilter = filters.some((f) => (f.is_default) && (f.domain ?? '').includes('data_comanda'))
        return todayFilter
          ? ok('Filtre per defecte de búsqueda (data_comanda avui) detectat.')
          : warn('No s\'ha detectat un filtre per defecte que filtri comandes d\'avui — revisa els filtres de búsqueda.')
      },
    },
    {
      title: 'Context (default) de l\'acció comanda.urgent estableix estat',
      run: async () => {
        const data = await json2(values, 'ir.actions.act_window', 'search_read', {
          domain: [['res_model', '=', 'comanda.urgent']],
          fields: ['name', 'context'],
          limit: 3,
        })
        const actions = Array.isArray(data) ? data : []
        if (!actions.length) return warn('No s\'ha trobat cap acció de finestra per a comanda.urgent.')
        const hasContext = actions.some((a) => (a.context ?? '').includes('default_estat'))
        return hasContext
          ? ok('Context de l\'acció té default_estat configurat.')
          : warn('No s\'ha detectat default_estat al context — revisa la configuració de l\'acció.')
      },
    },
    {
      title: 'Model comanda.especial existeix (herència delegació)',
      run: async () => {
        const data = await json2(values, 'comanda.especial', 'fields_get', {})
        return data ? ok('comanda.especial respon — herència per delegació detectada.') : fail('No hi ha metadades de comanda.especial.')
      },
    },
    {
      title: 'Model restaurant.avaluador existeix',
      run: async () => {
        const data = await json2(values, 'restaurant.avaluador', 'fields_get', {})
        return data ? ok('restaurant.avaluador respon.') : fail('No hi ha metadades de restaurant.avaluador.')
      },
    },
    {
      title: 'restaurant.avaluador té registres declarats',
      run: async () => {
        const data = await json2(values, 'restaurant.avaluador', 'search_read', {
          domain: [],
          fields: ['nom_model', 'model_heretat', 'tipus_herencia'],
          limit: 10,
        })
        const recs = Array.isArray(data) ? data : []
        return recs.length > 0
          ? ok(`${recs.length} registres a restaurant.avaluador.`)
          : warn('Cap registre a restaurant.avaluador — recorda afegir-hi les dades.')
      },
    },
    {
      title: 'Prefix URGENT/ al crear comanda urgent',
      run: async () => {
        let createdId = null
        try {
          const create = await json2(values, 'comanda.urgent', 'create', {
            values: { name: 'Test_123', estat: 'esborrany' },
          })
          createdId = create
          if (!createdId) return fail('No ha retornat ID en crear comanda urgent.')
          const read = await json2(values, 'comanda.urgent', 'read', {
            ids: createdId, fields: ['name'],
          })
          const rec = Array.isArray(read) ? read[0] : null
          const hasPrefix = rec?.name?.startsWith('URGENT/')
          return hasPrefix
            ? ok(`Comanda urgent creada amb name="${rec.name}" — prefix URGENT/ correcte.`)
            : fail(`Name resultant: "${rec?.name}" — falta el prefix URGENT/.`)
        } finally {
          if (createdId) {
            await json2(values, 'comanda.urgent', 'unlink', { ids: [createdId] }).catch(() => {})
          }
        }
      },
    },
    {
      title: 'Acció de comanda.urgent té domain exclòs lliurat',
      run: async () => {
        const data = await json2(values, 'ir.actions.act_window', 'search_read', {
          domain: [['res_model', '=', 'comanda.urgent']],
          fields: ['name', 'domain'],
          limit: 3,
        })
        const actions = Array.isArray(data) ? data : []
        if (!actions.length) return warn('No s\'ha trobat cap acció de finestra per a comanda.urgent.')
        const found = actions.some((a) => (a.domain ?? '').includes('lliurat'))
        return found ? ok('El domain de l\'acció exclou comandes en estat lliurat.') : warn('El domain de l\'acció no sembla filtrar per \'lliurat\' — revisa la configuració.')
      },
    },
  ],
})
