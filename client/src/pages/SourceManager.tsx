import { useEffect, useState } from 'react'
import {
  Table, Button, Modal, Form, Input, Select, Tag, Space, message, Upload,
  Steps, Card, Alert, Descriptions, List,
} from 'antd'
import {
  PlusOutlined, ReloadOutlined, UploadOutlined, DownloadOutlined,
  CheckCircleOutlined, CloseCircleOutlined,
} from '@ant-design/icons'
import {
  fetchSources, createSource, deleteSource,
  fetchMappableFields, previewImport, executeImport, fetchSourceLogs,
  getExportUrl,
} from '../api'
import type { Source, SourceType } from '../types'

const typeLabels: Record<SourceType, string> = {
  excel: 'Excel', csv: 'CSV', manual: '手动录入',
}

export default function SourceManager() {
  const [sources, setSources] = useState<Source[]>([])
  const [loading, setLoading] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [form] = Form.useForm()

  // Import state
  const [importOpen, setImportOpen] = useState(false)
  const [importSourceId, setImportSourceId] = useState<string>('')
  const [importStep, setImportStep] = useState(0) // 0=upload, 1=map, 2=preview, 3=result
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importColumns, setImportColumns] = useState<string[]>([])
  const [importPreviewRows, setImportPreviewRows] = useState<Record<string, string | null>[]>([])
  const [importTotal, setImportTotal] = useState(0)
  const [importMapping, setImportMapping] = useState<Record<string, string>>({})
  const [mappableFields, setMappableFields] = useState<{ value: string; label: string }[]>([])
  const [importResult, setImportResult] = useState<{ imported: number; failed: number; total: number; status: string; errors: string[] } | null>(null)
  const [importing, setImporting] = useState(false)

  // Logs state
  const [logsOpen, setLogsOpen] = useState(false)
  const [logsSourceId, setLogsSourceId] = useState('')
  const [logs, setLogs] = useState<any[]>([])

  const load = async () => {
    setLoading(true)
    try {
      setSources(await fetchSources())
    } catch (e: any) {
      message.error(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleAdd = async () => {
    const values = await form.validateFields()
    try {
      await createSource({ name: values.name, type: values.type, config: { fieldMapping: {} } })
      message.success('添加成功')
      setAddOpen(false)
      form.resetFields()
      load()
    } catch (e: any) {
      message.error(e.message)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await deleteSource(id)
      message.success('删除成功')
      load()
    } catch (e: any) {
      message.error(e.message)
    }
  }

  // --- Import flow ---

  const startImport = (sourceId: string) => {
    setImportSourceId(sourceId)
    setImportStep(0)
    setImportFile(null)
    setImportMapping({})
    setImportResult(null)
    setImportOpen(true)
    if (!mappableFields.length) {
      fetchMappableFields().then(setMappableFields).catch(() => {})
    }
  }

  const handleFileUpload = async (file: File) => {
    const source = sources.find(s => s.id === importSourceId)
    if (!source) return false
    setImportFile(file)
    try {
      const result = await previewImport(file, source.type)
      setImportColumns(result.columns)
      setImportPreviewRows(result.rows)
      setImportTotal(result.total)
      // Auto-map: try to match column names
      const autoMap: Record<string, string> = {}
      const fieldKeywords: Record<string, string[]> = {
        title: ['标题', '任务', '名称', 'title', 'name'],
        description: ['描述', '说明', 'description', 'desc'],
        category: ['分类', '类型', 'category', 'type'],
        status: ['状态', 'status'],
        priority: ['优先级', 'priority'],
        difficulty: ['困难', '难度', 'difficulty'],
        workload_estimate: ['工作量', '人天', 'workload'],
        delivery_date: ['交付', '完成时间', '截止', 'delivery', 'due', 'date'],
        progress: ['进度', 'progress'],
        investment_ratio: ['投入', '占比', 'ratio'],
        assignee_name: ['负责人', '责任人', '人员', 'assignee', 'owner'],
        source_original_id: ['编号', 'ID', '序号', 'id'],
        target_version: ['目标版本', '版本', 'release', 'version'],
        help_target: ['求助对象', '协助对象', 'support owner', 'help target'],
        help_request: ['求助内容', '协助内容', '需要帮助', 'help request'],
      }
      for (const col of result.columns) {
        const lower = col.toLowerCase()
        for (const [field, keywords] of Object.entries(fieldKeywords)) {
          if (keywords.some(kw => lower.includes(kw.toLowerCase()))) {
            autoMap[col] = field
            break
          }
        }
      }
      setImportMapping(autoMap)
      setImportStep(1)
    } catch (e: any) {
      message.error(e.message)
    }
    return false // prevent antd default upload
  }

  const handlePreview = () => {
    setImportStep(2)
  }

  const handleExecute = async () => {
    if (!importFile) return
    setImporting(true)
    try {
      const result = await executeImport(importFile, importSourceId, importMapping)
      setImportResult(result)
      setImportStep(3)
      load()
    } catch (e: any) {
      message.error(e.message)
    } finally {
      setImporting(false)
    }
  }

  // --- Logs ---

  const showLogs = async (sourceId: string) => {
    setLogsSourceId(sourceId)
    try {
      setLogs(await fetchSourceLogs(sourceId))
    } catch { setLogs([]) }
    setLogsOpen(true)
  }

  const columns = [
    { title: '名称', dataIndex: 'name', key: 'name' },
    { title: '类型', dataIndex: 'type', key: 'type', render: (v: SourceType) => <Tag>{typeLabels[v]}</Tag> },
    { title: '创建时间', dataIndex: 'created_at', key: 'created_at', width: 180 },
    {
      title: '操作', key: 'action', width: 280,
      render: (_: unknown, record: Source) => (
        <Space>
          <Button size="small" type="primary" onClick={() => startImport(record.id)}>导入数据</Button>
          <Button size="small" onClick={() => showLogs(record.id)}>日志</Button>
          <Button size="small" onClick={() => {
            const url = getExportUrl({ source_id: record.id })
            window.open(url, '_blank')
          }} icon={<DownloadOutlined />}>导出</Button>
          <Button size="small" danger onClick={() => Modal.confirm({ title: '确认删除？', onOk: () => handleDelete(record.id) })}>删除</Button>
        </Space>
      ),
    },
  ]

  const logColumns = [
    { title: '时间', dataIndex: 'timestamp', key: 'ts', width: 180 },
    { title: '成功', dataIndex: 'records_imported', key: 'ok', width: 60 },
    { title: '失败', dataIndex: 'records_failed', key: 'fail', width: 60 },
    { title: '状态', dataIndex: 'status', key: 'status', width: 80,
      render: (v: string) => v === 'success' ? <Tag color="green">成功</Tag> : v === 'partial' ? <Tag color="orange">部分</Tag> : <Tag color="red">失败</Tag> },
    { title: '错误详情', dataIndex: 'error_detail', key: 'err', ellipsis: true },
  ]

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>
          <Button icon={<DownloadOutlined />} onClick={() => window.open(getExportUrl(), '_blank')}>
            导出全部事项
          </Button>
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => { form.resetFields(); setAddOpen(true) }}>
          添加来源
        </Button>
      </div>

      <Table rowKey="id" columns={columns} dataSource={sources} loading={loading} pagination={false} />

      {/* Add Source Modal */}
      <Modal title="添加数据来源" open={addOpen} onOk={handleAdd} onCancel={() => setAddOpen(false)} destroyOnClose>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="来源名称" rules={[{ required: true, message: '请输入名称' }]}>
            <Input placeholder="如：Q3需求单、线上问题单" />
          </Form.Item>
          <Form.Item name="type" label="类型" rules={[{ required: true }]} initialValue="excel">
            <Select options={Object.entries(typeLabels).map(([k, v]) => ({ value: k, label: v }))} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Import Modal */}
      <Modal
        title="数据导入"
        open={importOpen}
        onCancel={() => setImportOpen(false)}
        width={800}
        footer={importStep === 3 ? <Button onClick={() => setImportOpen(false)}>关闭</Button> : undefined}
        destroyOnClose
      >
        <Steps current={importStep} items={[
          { title: '上传文件' },
          { title: '字段映射' },
          { title: '预览确认' },
          { title: '导入结果' },
        ]} style={{ marginBottom: 24 }} />

        {/* Step 0: Upload */}
        {importStep === 0 && (
          <Upload.Dragger
            accept=".csv,.xlsx,.xls"
            beforeUpload={handleFileUpload}
            showUploadList={false}
            style={{ padding: 40 }}
          >
            <p className="ant-upload-drag-icon"><UploadOutlined style={{ fontSize: 48, color: '#1890ff' }} /></p>
            <p>点击或拖拽文件到此区域上传</p>
            <p style={{ color: '#999' }}>支持 .csv / .xlsx / .xls 文件</p>
          </Upload.Dragger>
        )}

        {/* Step 1: Mapping */}
        {importStep === 1 && (
          <div>
            <Alert message={`文件包含 ${importTotal} 条数据，${importColumns.length} 个列`} type="info" style={{ marginBottom: 16 }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {importColumns.map(col => (
                <div key={col} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ flex: 1, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={col}>
                    {col}
                  </span>
                  <span>→</span>
                  <Select
                    style={{ flex: 1 }}
                    allowClear
                    placeholder="选择映射字段"
                    value={importMapping[col] || undefined}
                    onChange={v => setImportMapping(prev => ({ ...prev, [col]: v || '' }))}
                    options={mappableFields.map(f => ({ value: f.value, label: f.label }))}
                  />
                </div>
              ))}
            </div>
            <div style={{ marginTop: 16, textAlign: 'right' }}>
              <Space>
                <Button onClick={() => setImportStep(0)}>上一步</Button>
                <Button type="primary" onClick={handlePreview}
                  disabled={!Object.values(importMapping).some(v => v === 'title')}>
                  下一步：预览
                </Button>
              </Space>
            </div>
          </div>
        )}

        {/* Step 2: Preview */}
        {importStep === 2 && (
          <div>
            <Alert message={`即将导入 ${importTotal} 条数据`} type="info" style={{ marginBottom: 16 }} />
            <Descriptions size="small" column={2} bordered style={{ marginBottom: 16 }}>
              <Descriptions.Item label="映射规则">
                {Object.entries(importMapping).filter(([, v]) => v).map(([k, v]) =>
                  `${k}→${mappableFields.find(f => f.value === v)?.label || v}`
                ).join('、') || '无映射'}
              </Descriptions.Item>
            </Descriptions>
            <Table
              size="small"
              scroll={{ x: true }}
              pagination={false}
              dataSource={importPreviewRows}
              rowKey={(_, i) => String(i)}
              columns={importColumns.map(col => ({
                title: col + (importMapping[col] ? ` → ${mappableFields.find(f => f.value === importMapping[col])?.label || ''}` : ''),
                dataIndex: col,
                key: col,
                width: 120,
                ellipsis: true,
              }))}
            />
            <div style={{ marginTop: 16, textAlign: 'right' }}>
              <Space>
                <Button onClick={() => setImportStep(1)}>上一步</Button>
                <Button type="primary" loading={importing} onClick={handleExecute}>确认导入</Button>
              </Space>
            </div>
          </div>
        )}

        {/* Step 3: Result */}
        {importStep === 3 && importResult && (
          <div>
            <Result
              status={importResult.status === 'failed' ? 'error' : 'success'}
              title={importResult.status === 'failed' ? '导入失败' : '导入完成'}
              subTitle={`成功 ${importResult.imported} 条，失败 ${importResult.failed} 条，共 ${importResult.total} 条`}
            />
            {importResult.errors.length > 0 && (
              <Card title="错误详情" size="small" style={{ marginTop: 16 }}>
                <List size="small" dataSource={importResult.errors}
                  renderItem={(item: string) => <List.Item style={{ color: '#ff4d4f', fontSize: 12 }}>{item}</List.Item>} />
              </Card>
            )}
          </div>
        )}
      </Modal>

      {/* Logs Modal */}
      <Modal
        title="导入日志"
        open={logsOpen}
        onCancel={() => setLogsOpen(false)}
        footer={null}
        width={700}
      >
        <Table rowKey="id" columns={logColumns} dataSource={logs} size="small" pagination={{ pageSize: 10 }} />
      </Modal>
    </div>
  )
}

// Inline Result component to avoid antd import conflict
function Result({ status, title, subTitle }: { status: 'success' | 'error'; title: string; subTitle: string }) {
  const icon = status === 'success' ? <CheckCircleOutlined style={{ fontSize: 48, color: '#52c41a' }} /> : <CloseCircleOutlined style={{ fontSize: 48, color: '#ff4d4f' }} />
  return (
    <div style={{ textAlign: 'center', padding: '24px 0' }}>
      <div>{icon}</div>
      <div style={{ fontSize: 20, fontWeight: 500, marginTop: 16 }}>{title}</div>
      <div style={{ color: '#666', marginTop: 8 }}>{subTitle}</div>
    </div>
  )
}
