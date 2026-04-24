/* ============================================================
   AX Revenue OS — Supabase Client
   ============================================================ */

const SupabaseDB = {
  client: null,
  bucket: 'axros',

  DEFAULT_URL: '',
  DEFAULT_KEY: '',

  init() {
    let url = Store.get('supabase_url', '') || this.DEFAULT_URL;
    let key = Store.get('supabase_key', '') || this.DEFAULT_KEY;
    if (!url || !key) return false;
    if (typeof supabase === 'undefined') return false;
    this.client = supabase.createClient(url, key);
    if (!Store.get('supabase_url', '')) {
      Store.set('supabase_url', url);
      Store.set('supabase_key', key);
    }
    return true;
  },
  isReady() { return !!this.client; },
  setConfig(url, key) {
    Store.set('supabase_url', url);
    Store.set('supabase_key', key);
    if (typeof supabase !== 'undefined') this.client = supabase.createClient(url, key);
  },
  async ping() {
    if (!this.client) throw new Error('Supabase 클라이언트 없음');
    const { error } = await this.client.from('contracts').select('id', { count: 'exact', head: true });
    if (error) throw error;
    return true;
  },

  // ============================================================
  // Contracts
  // ============================================================
  async listContracts({ status, categoryId, search, limit = 100 } = {}) {
    if (!this.client) throw new Error('Supabase 미연결');
    let q = this.client.from('contracts')
      .select('*, customer:customers(*), solution:solutions(*, category:categories(*))')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (status) q = q.eq('status', status);
    if (search) q = q.or(`contract_no.ilike.%${search}%`);
    const { data, error } = await q;
    if (error) throw error;
    // categoryId 필터는 클라이언트에서 (nested filter는 번거로움)
    return (data || []).filter(r => !categoryId || r.solution?.category?.id === categoryId);
  },

  async getContract(id) {
    if (!this.client) throw new Error('Supabase 미연결');
    const { data, error } = await this.client.from('contracts')
      .select('*, customer:customers(*), solution:solutions(*, category:categories(*)), payments(*)')
      .eq('id', id).single();
    if (error) throw error;
    return data;
  },

  async createContract(payload) {
    if (!this.client) throw new Error('Supabase 미연결');
    const { data, error } = await this.client.from('contracts')
      .insert([payload]).select().single();
    if (error) throw error;
    return data;
  },

  async updateContract(id, patch) {
    if (!this.client) throw new Error('Supabase 미연결');
    const { data, error } = await this.client.from('contracts')
      .update(patch).eq('id', id).select().single();
    if (error) throw error;
    return data;
  },

  // ============================================================
  // Customers
  // ============================================================
  async listCustomers() {
    if (!this.client) throw new Error('Supabase 미연결');
    const { data, error } = await this.client.from('customers')
      .select('*').order('company_name');
    if (error) throw error;
    return data || [];
  },
  async upsertCustomer(payload) {
    if (!this.client) throw new Error('Supabase 미연결');
    const { data, error } = await this.client.from('customers')
      .upsert(payload, { onConflict: 'company_name' }).select().single();
    if (error) throw error;
    return data;
  },

  // ============================================================
  // Solutions & Categories
  // ============================================================
  async listCategories() {
    if (!this.client) throw new Error('Supabase 미연결');
    const { data, error } = await this.client.from('categories')
      .select('*').eq('is_active', true).order('display_order');
    if (error) throw error;
    return data || [];
  },
  async listSolutions(categoryId = null) {
    if (!this.client) throw new Error('Supabase 미연결');
    let q = this.client.from('solutions')
      .select('*, category:categories(*)').eq('is_active', true);
    if (categoryId) q = q.eq('category_id', categoryId);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },

  // ============================================================
  // Payments
  // ============================================================
  async listPayments(contractId = null) {
    if (!this.client) throw new Error('Supabase 미연결');
    let q = this.client.from('payments').select('*').order('due_date');
    if (contractId) q = q.eq('contract_id', contractId);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },
  async createPayment(payload) {
    if (!this.client) throw new Error('Supabase 미연결');
    const { data, error } = await this.client.from('payments')
      .insert([payload]).select().single();
    if (error) throw error;
    return data;
  },

  // ============================================================
  // KPI Metrics
  // ============================================================
  async saveKpi(payload) {
    if (!this.client) throw new Error('Supabase 미연결');
    const { data, error } = await this.client.from('kpi_metrics')
      .upsert(payload, { onConflict: 'solution_id,customer_id,period_month' })
      .select().single();
    if (error) throw error;
    return data;
  },
  async listKpi({ solutionId, customerId, period } = {}) {
    if (!this.client) throw new Error('Supabase 미연결');
    let q = this.client.from('kpi_metrics').select('*');
    if (solutionId) q = q.eq('solution_id', solutionId);
    if (customerId) q = q.eq('customer_id', customerId);
    if (period) q = q.eq('period_month', period);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },

  // ============================================================
  // Alerts
  // ============================================================
  async listAlerts({ unreadOnly = false } = {}) {
    if (!this.client) throw new Error('Supabase 미연결');
    let q = this.client.from('alerts')
      .select('*, contract:contracts(*, customer:customers(*), solution:solutions(*))')
      .eq('is_dismissed', false)
      .order('due_date', { ascending: true });
    if (unreadOnly) q = q.eq('is_read', false);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },
  async markAlertRead(id) {
    if (!this.client) throw new Error('Supabase 미연결');
    const { error } = await this.client.from('alerts').update({ is_read: true }).eq('id', id);
    if (error) throw error;
  },
  async dismissAlert(id) {
    if (!this.client) throw new Error('Supabase 미연결');
    const { error } = await this.client.from('alerts').update({ is_dismissed: true }).eq('id', id);
    if (error) throw error;
  },

  // ============================================================
  // Storage (계약서 파일)
  // ============================================================
  async uploadContractFile(file, contractNo) {
    if (!this.client) throw new Error('Supabase 미연결');
    const ext = file.name.split('.').pop();
    const path = `contracts/${contractNo || Date.now()}.${ext}`;
    const { error } = await this.client.storage.from(this.bucket)
      .upload(path, file, { upsert: true, contentType: file.type });
    if (error) throw error;
    const { data: urlData } = this.client.storage.from(this.bucket).getPublicUrl(path);
    return urlData.publicUrl;
  },
};

// 페이지 로드 시 자동 초기화 시도
document.addEventListener('DOMContentLoaded', () => {
  if (typeof supabase !== 'undefined') SupabaseDB.init();
});
