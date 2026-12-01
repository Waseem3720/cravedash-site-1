import { api } from './client'

/**
 * Everything the menu needs: categories, products, addons, deals.
 * The local gateway has no combined `/catalog` for guests, so the four public
 * lists are fetched together.
 */
export async function getCatalog(branchId = '') {
  // Categories, products, deals and add-ons all scope to the active branch.
  const query = branchId ? { branch_id: branchId } : undefined
  const [categories, products, deals, addons] = await Promise.all([
    api.get('/public/categories', { query }),
    api.get('/public/products', { query }),
    api.get('/public/deals', { query }),
    api.get('/public/addons', { query })
  ])
  return { categories, products, deals, addons }
}

export function getCategories(branchId = '') {
  return api.get('/public/categories', { query: branchId ? { branch_id: branchId } : undefined })
}

export function getProducts(branchId = '') {
  return api.get('/public/products', { query: branchId ? { branch_id: branchId } : undefined })
}

export function getProduct(id, branchId = '') {
  return api.get(`/public/products/${id}`, { query: branchId ? { branch_id: branchId } : undefined })
}

export function getAddons(branchId = '') {
  return api.get('/public/addons', { query: branchId ? { branch_id: branchId } : undefined })
}

export function getDeals(branchId = '') {
  return api.get('/public/deals', { query: branchId ? { branch_id: branchId } : undefined })
}

/** The public deals route lists every deal, so one deal is picked out of that list. */
export async function getDeal(id, branchId = '') {
  const deals = await getDeals(branchId)
  return (Array.isArray(deals) ? deals : []).find((deal) => String(deal.id) === String(id)) || null
}

/** Product with its linked add-ons (`addons` + `addon_details`). */
export function getProductDetails(id, branchId = '') {
  return api.get(`/public/products/${id}`, { query: branchId ? { branch_id: branchId } : undefined })
}

/** The ids of the products on one branch's menu, so a basket can be checked against another branch. */
export async function getBranchProductIds(branchId) {
  const rows = await api.get('/public/products', { query: { branch_id: branchId } })
  return new Set((Array.isArray(rows) ? rows : []).map((product) => String(product.id)))
}
