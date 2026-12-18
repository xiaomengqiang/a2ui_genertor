# 组件映射总表（antd → eview-react）

> 本表覆盖 antd 常用组件到 eview-react 的完整映射。每行标注：有对应 / 组合替代 / 无对应需手写。
> 文末另附**属性拼写异常**（官方拼错的属性名）和**回调签名差异**（首参是值不是 event）两张速查表。
> eview-react 组件的完整 API 详见本 skill 的 `references/components/<组件>.md`。

## 通用

| antd | eview-react | 关键 API 差异 |
|------|-----------|-------------|
| `Button type="primary"` | `Button status="primary"` | `type`→`status`（default/primary/risk/text）；无 `loading`/`htmlType`/`danger`；文字用 `text`（**带 `leftIcon`/`rightIcon`/`icon` 时必须用 `text`，不能用 children，否则图标不渲染**；无图标时可等价用 children）；处理中用 `disabled`+文案切换；`size` 现支持 `small/middle/large`（默认 `middle`），与 antd 一致可透传（旧 `normal`→`middle`） |
| `Button danger` | `Button status="risk"` | 同上 |
| `Button type="text" shape="circle" icon={<Icon/>}`（无 children，纯图标按钮） | `<IconPlusIc* onClick title/>` 直接 | antd `shape="circle"`/`type="text"`+`icon`+无 children 是纯图标按钮信号；**剥 Button 外壳，`onClick`/`title` 直接搬到内层 `<IconPlusIc* />`**（`IconButton` 已弃用）；antd 的 `message.success` 提示文案移到原生 `title` 属性；**`icon` 的尺寸（`<Icon size>` / antd `style.fontSize`）吸附后写到 `<IconPlusIc* iconSize={N} />`（默认 14；吸附规则见 [match-icons.cjs](../scripts/match-icons.cjs)）** |
| `Button icon={...}`（有文字 children） | `Button leftIcon` / `rightIcon` | 仅当有文字 children 时；无 children 的纯图标按钮剥外壳走 `<IconPlusIc* onClick title/>`（见上行，`IconButton` 已弃用）；**`icon` 的尺寸同样落到内层 `<IconPlusIc* iconSize={N} />`；文字搬 `text=`，不要保留 children（children 与 leftIcon/rightIcon 同时存在会让图标不渲染）** |
| `Space` | flex div + `gap` | 无对应组件；用 `<div style={{ display:'flex', gap:'0.75rem' }}>`；见 [handwrite-templates.md](handwrite-templates.md) §7 |
| `Typography.Link` | `Button status="text"` | 或手写 `<a>` |
| `Typography.Title` | 手写 `<h1>`~`<h6>` | 用 `--fontSizeLarge` / `--titleFontSize` 变量 |
| `Typography.Text` | 手写 `<span>` | 用源项目 CSS 变量 |
| `Divider` | `Divider` | API 基本一致；`type="vertical"` 行内竖线 |

## 表单与输入

> **`size` 现支持**：`TextField` / `SearchInput` / `Select` / `MultipleSelect` / `InputSelect` / `TreeSelector` / `DatePicker` / `TimePicker` 现支持 `size: 'small' \| 'middle' \| 'large'`（默认 `middle`），枚举与 antd 一致、可直接透传；迁移时无需丢弃源 antd `size`（`IPInput`、`DropDown` 同步支持，见各自文档）。**`Steps` 原生支持 `size: 'mini' \| 'small' \| 'middle' \| 'large'`**（比通用三档多一个 `mini`，直接传 `size` prop；**antd dot（圆点）形态迁移用 `size="mini"`**，见 [Steps.md](components/Steps.md) §6）。

| antd | eview-react | 关键 API 差异 |
|------|-----------|-------------|
| `Input` | `TextField` | `onChange(value, oldValue, event)` 首参是值；`validator` 返回 `{result,message}`；`required` 自带星号；无 `allowClear`/`rules`/`onPressEnter`；**`prefix`/`suffix` 直接透传**（包壳 `@/shared/TextField` 已支持 `prefix`——内部 `.prefix-wrapper` 绝对定位实现，用法与 `suffix` 一致；`suffix` 透传 eview 原生；antd 调用点 `prefix`/`suffix` 原样搬，**禁止用外层 DOM 包裹 TextField + 前后缀节点**）；⚠️ 导入 `@/shared/TextField`（包壳，非 `@nce/eview-react/TextField`） |
| `Input.TextArea` | `TextArea` | `onChange(targetValue, value, event)`；`onBlur(event)` 无 value；`maxLength` 自带右下角计数（替代 `showCount`）；无 `autoSize`/`allowClear`；无 ref 方法；⚠️ 导入 `@/shared/TextArea`（包壳，非 `@nce/eview-react/TextArea`） |
| `Input.Search` | `SearchInput` | `onSearch` 值变化也触发（需防抖）；`onClear(value)`；`placeholder` 保留；`onSuggest` vs `popItems` 互斥；⚠️ 导入 `@/shared/SearchInput`（包壳，非 `@nce/eview-react/SearchInput`） |
| `Input.Password` | `TextField type="password"` | 需 `isAllowToModifyPasswordByProps` 才能 props 清空/回填；`autoComplete="off"` |
| `InputNumber` | `Spinner` | `onChange(value)` 只在有效值触发；`onInputError(value)` 接无效值；重置加 `doNotFocusWhenValueUpdate`；`min/max/step/precision`；⚠️ 导入 `@/shared/Spinner`（包壳，非 `@nce/eview-react/Spinner`） |
| `Mentions` | 手写 | 无对应 |
| `Select` | `Select` | `options` 字段 `label`→`text`；`placeholder`→`defaultLabel`（**仅 Select 转 defaultLabel；InputSelect/MultipleSelect 保留 `placeholder`**）；`onChange(value, oldValue, text, oldText, event)` 五参；`enableClear`；`virtualScroll` >100 项；`defaultValue`→初始 `value` state（**必须设默认选中值**：无 `defaultValue` 时取 `options[0].value`）；⚠️ 导入 `@/shared/Select`（包壳，非 `@nce/eview-react/Select`） |
| `Select mode="multiple"` | `MultipleSelect` | 删 `mode`；`value` 数组；`onChange(value[], changeValue[], event)` 三参（首参是全部选中、次参是本次变化项）；**`placeholder` 保留**（不是 `defaultLabel`）；**`showSearch`→`searchable`**（MultipleSelect 的搜索 prop，不是 showSearch）；`maxTagCount`→`displayItems`（输入框最多预览条数）；`allowClear`→`enableCloseIcon`（已选项带 ×）+ 清空用 `setValue([])`（MultipleSelect 无 `enableClear`）；`selectAll`/`selectAllText`；`virtualScroll`/`listHeight`；⚠️ 导入 `@/shared/MultipleSelect`（包壳，非 `@nce/eview-react/MultipleSelect`）；见 [MultipleSelect.md](components/MultipleSelect.md) |
| `Select mode="tags"` | `MultipleSelect` | 同 `mode="multiple"`（删 `mode`、`value` 数组、`placeholder` 保留、`onChange` 三参、`showSearch`→`searchable`、`maxTagCount`→`displayItems`）；**⚠️ tags 的"输入新建标签"能力 eview MultipleSelect 不支持**——迁移后丢失新建，需业务自行补（如另加 `InputSelect` 录入 + 把新值 append 进 `options` 与 `value`）；⚠️ 导入 `@/shared/MultipleSelect`（包壳）；见 [MultipleSelect.md](components/MultipleSelect.md) |
| `Select showSearch` | `InputSelect` | **可过滤只能选**（输入过滤选项，仍只能选 options 中的值，不能输入任意值）；**`onlySelect` 必传 `true`**（输入只用于过滤、失焦清空未匹配文字、只有选项 value 保留）；`options=[{text,value}]`；**`placeholder` 保留**（不转 `defaultLabel`——InputSelect 用 `placeholder`，与 Select 的 `defaultLabel` 不同）；`onChange(value, oldValue)` **两参**（非 Select 的五参）；删 `showSearch`/`filterOption`/`optionFilterProp`/`defaultActiveFirstOption`；`enableClear`/`virtualScroll`/`size`/`required`/`disabled` 同 Select；⚠️ 导入 `@/shared/InputSelect`（包壳，非 `@nce/eview-react/InputSelect`）；见 [InputSelect.md](components/InputSelect.md) |
| `AutoComplete` | `InputSelect` | **可输入任意值**（允许选项之外的值，区别于 `Select showSearch` 的"只能选"）；**不传 `onlySelect`**（输入文字可作值保留）；`options=[{text,value}]`；**`placeholder` 保留**；`onChange(value, oldValue)` 两参；`onInputEnter(e, value)` 处理回车提交输入值；删 `filterOption`/`backfill`；⚠️ 导入 `@/shared/InputSelect`（包壳）；见 [InputSelect.md](components/InputSelect.md) |
| `Cascader` | `Cascader`（`@/shared/Cascader` 手写） | 导入 `@/shared/Cascader`（scaffold 手写组件，非 `@nce/eview-react`）；**API 基本同 antd Cascader，调用点几乎零改动**——`options`/`value`/`onChange`/`placeholder`/`disabled`/`allowClear`/`showSearch`/`changeOnSelect`/`multiple`/`fieldNames`/`expandTrigger`/`loadData`/`displayRender`/`open` 等均保留 antd 写法 |
| `TreeSelect` | `TreeSelector` | `treeData=[{id,text,children?}]`；`value` 是 id 字符串/数组（非旧 TreeSelect 节点对象数组）；`onChange(value: string|string[], checkedKeys?)` 首参是 id；多选用 `enableCheckbox`（无 `enableMultiSelect`）；清除用 `clearable`（非 `enableCloseIcon`）；`expandedKeys`/`onlySelect`/`isClickableNonLeaf` 单选用；⚠️ 导入 `@/shared/TreeSelector`（包壳，非 `@nce/eview-react/TreeSelector`） |
| `Checkbox` | `Checkbox` | `onChange(value, checked, event, additionalData)`；`onPreChange` 拦截 |
| `Checkbox.Group` | `CheckboxGroup` | `data=[{text,value}]`；`value[]`；`selectAll`；`rows` |
| `Radio` | `Radio` | `onChange(value, event)` 参数顺序有冲突，用兼容写法；⚠️ 导入 `@nce/eview-react/Radio`（非包壳）；见 [Radio.md](components/Radio.md) |
| `Radio.Group` | `RadioGroup` | `data=[{text,value}]`；需 `isControlled` 才受控；`onChange` 参数顺序有冲突，用兼容写法；**⚠️ RadioGroup 必须从 `@nce/eview-react/RadioGroup` 默认导入**（`@nce/eview-react/Radio` 只导出 Radio 本身、不导出 RadioGroup，禁止 `import { RadioGroup } from '@nce/eview-react/Radio'`）；见 [Radio.md](components/Radio.md) |
| `Radio.Button` | `SelectCard` | 导出名 SelectCard（不是 Segmented）；`data=[{text,value}]`；`onChange(value,event)`；禁用是 `disable`（不是 disabled）；选项带 `icon` → 并入 `text`（SelectCard `data` 无 `icon` 字段，见 SelectCard.md §选项图标） |
| `Segmented` | `SelectCard` | 映射同 `Radio.Button`：`options` 字符串数组或 `{label,value}` 对象数组 → `data=[{text,value}]`；`defaultValue` 转为初始 `value` state；`block`→无对应（宽度走 `style`/`itemStyle`）；`disabled`→`disable`；`onChange(value)` 首参即为选中值；选项带 `icon` → 并入 `text`（SelectCard `data` 无 `icon` 字段，见 SelectCard.md §选项图标） |
| `Switch` | `Toggle` | `checked`→`toggled`；`onChange`→`onToggle(value)`；`data=[关,开]`；`taggledChildren`（拼错）；`Switch isControlToggled` 二次确认；**`disabled` 保留不变**（Toggle 用 `disabled` 正确拼写，**不是 `disable`**——`disable` 只属于 SelectCard/FileUpload） |
| `Slider` | `DragInput` | `value` **永远是数组**；`type="range"` 开双滑块；`markIndexes` 数组；导出名是 DragInput 不是 Slider；**`displayInput` 默认 `true`（内置输入框）**——源 Slider 单独使用（无 `InputNumber`）→ 显式 `displayInput={false}`；源 Slider + `InputNumber` 同值组合 → 保留默认并删 `InputNumber`；见 [DragInput.md](components/DragInput.md) §2 |
| `Rate` | `Rating` | 取值是 `onClick(value)` 不是 onChange；`onMouseOver/Leave` 悬浮预览；`half`；`disabled` 只读 |
| `DatePicker` | `DatePicker` | **onChange 参数顺序与 antd 相反**：antd `(date, dateString)` → eview `(dateString, date, target?, dstDate?)`，第一参从 dayjs 对象变字符串（静默 bug，须换序，否则 setV 拿到字符串）；**value 类型 dayjs → native Date**（`value={dayjs(x)}` 须 `.toDate()`）；**不要无条件回写** `onChange` 字符串到 `value`（官方反例），用 `defaultValue`+`ref.getValue()` 或有效 Date 才回写；**`format` 按 type 整体替换为 eview 固定模式**（`yyyy-MM-dd` / `yyyy-MM-dd HH:mm:ss` / `yyyy-MM-dd HH:mm` / `yyyy-MM` / `yyyy-QQ` / `yyyy` / `yyyy-wo`），**禁止逐 token 转换** antd dayjs token（如 `M/D`→`M/d`、`YYYY-MM-DD`→`yyyy-mm-dd` 均错，eview format 不支持任意 token）；**`disabledDate`（函数）→ `dateRange`（仅固定连续区间，禁周末/特定日期列表等复杂逻辑无对等，丢弃改业务校验）**；`allowClear`/`open`/`onOpenChange`/`disabledTime`/`status`/`variant`/`cellRender`/`defaultPickerValue`/`onOk`/`suffixIcon`/`inputReadOnly`(→`readOnly`)/`placement`(→`popupDirection` 有损) 等无对等或重命名 prop 见 §2 antd prop 映射差异表；⚠️ 导入 `@/shared/DatePicker`（包壳，非 `@nce/eview-react/DatePicker`）。详见 [DatePicker.md](components/DatePicker.md) §2 |
| `DatePicker.RangePicker` | `DatePicker range={...}` | **JSX 标签必须改**：`<DatePicker.RangePicker>` → `<DatePicker range={...}>`（删 `.RangePicker` 成员，eview-react **无 RangePicker 导出**，残留即坏）；**不要用 `onOkClick`**（实测不返回 `fromDateObj/toDateObj`，分两次回调只返回单日期）；改用 `onChange` 的 `target` 参数（`'from'`/`'to'`）分别收集起止日期；**onChange 参数顺序与 antd 相反**（antd `(date, dateString)` → eview `(dateString, date, target?, dstDate?)`）；**range 数组里的 dayjs 须 `.toDate()`**（eview value 是 native Date）；**range 模式只支持 `type="date"`/`"datetime"`**（由源 `showTime` 决定：有→datetime，无→date；**不涉及 `picker`**，antd RangePicker 本身就是日期范围），**禁止**写 `type="month"`/`"quarter"`/`"year"`/`"week"`；**`format` 按 type 整体替换为 eview 固定模式**（`yyyy-MM-dd` / `yyyy-MM-dd HH:mm:ss` / `yyyy-MM-dd HH:mm`），**禁止逐 token 转换**源 dayjs format（如 `M/D`→`M/d` 非法）；**`ranges`（预设快捷范围）/`placeholder` 数组 /`separator`/`order` 无对等**（丢弃，placeholder 单字符串，见 §2）；`disabledDate`→`dateRange`（仅连续区间）；⚠️ 导入 `@/shared/DatePicker`（包壳）。详见 [DatePicker.md](components/DatePicker.md) §范围选择 + §2 |
| `RangePicker` | `DatePicker range={...}` | bare 导入形态（`import { RangePicker } from 'antd'` + `<RangePicker>`）；eview-react **无 RangePicker 导出**，JSX 标签必须改为 `<DatePicker range={...}>`（同 `DatePicker.RangePicker` 行）；`onChange` 用 `target`（`'from'`/`'to'`）收集起止，不要用 `onOkClick`；**onChange 参数顺序与 antd 相反**（`(date, dateString)`→`(dateString, date, target?, dstDate?)`）；**range 数组里的 dayjs 须 `.toDate()`**；**range 模式只支持 `type="date"`/`"datetime"`**（由源 `showTime` 决定：有→datetime，无→date；**不涉及 `picker`**），**禁止**写 `type="month"`/`"quarter"`/`"year"`/`"week"`；**`format` 按 type 整体替换为 eview 固定模式**（`yyyy-MM-dd` / `yyyy-MM-dd HH:mm:ss` / `yyyy-MM-dd HH:mm`），**禁止逐 token 转换**源 dayjs format（如 `M/D`→`M/d` 非法）；**`ranges`/`placeholder` 数组/`separator`/`order` 无对等**（丢弃，见 §2）；`disabledDate`→`dateRange`（仅连续区间）；⚠️ 导入 `@/shared/DatePicker`（包壳）。详见 [DatePicker.md](components/DatePicker.md) §范围选择 + §2 |
| `TimePicker` | `TimePicker` | `time` 是数字数组（非 antd `value`/`dayjs`）；`onChange(time: string[])` 回传字符串数组；`format` 小写 `hh:mm:ss`/`hh:mm`/`mm:ss`；无 `value`/`allowClear`/`RangePicker`；`amPm` 标记在 `time[3]`；`supportEmptyTime` 空值 `[]`；`timeEmbedded` 内联面板；`getValue()` 实例方法返回 string[]；⚠️ 导入 `@/shared/TimePicker`（包壳，非 `@nce/eview-react/TimePicker`） |
| `Upload` | `FileUpload` | 组件不发请求；`handleSubmit({event,data})` 自己发；`updateProgressStatus`/`fileUploadStatus` 回写；`disable`（不是 disabled）；`onReload` 重传 |

## 数据展示

| antd | eview-react | 关键 API 差异 |
|------|-----------|-------------|
| `Table` | `Table` | `dataSource`→`dataset`；`rowKey`→（`keyIndex` 已废弃，勾选回调 `onRowCheck` 改用行序号）；`columns[].dataIndex`→`key`；**`columns[].fixed` 默认不迁移 freezeCol——eview `freezeCol` 无条件冻结（sticky+阴影），antd `fixed` 仅横向溢出时才有视觉效果，源列写了 `fixed` ≠ 源页面视觉冻结；仅当源列有 `fixed` 且源表 `scroll.x`/列宽合计明显超出容器宽（真的会横向滚动）时才加列 `freezeCol: true` + 表 `freezeColPosition`，其余情况列与表上都不写**（见 [Table.md](components/Table.md) §5 冻结列行）；`pagination`→`enablePagination`+`pagingProps`+`onPageChange`；`rowSelection`→`enableCheckBox`+`onRowCheck`（行序号数组，需选中数据时用 `checkedIndexes` 配合 `dataset` 按索引取值，**不要用 `ref.getCheckedRowsData()`——实测返回数据不对**）；`emptyText`→`emptyTableMsg`；**render 函数保留——行数据取第 4 参 `row.rawData`（不是第 2 参 `rowData`，且 `row.rawData` 可能为 undefined，访问字段写 `row.rawData?.xxx`，见 [Table.md](components/Table.md) 顶部）；并需检查 i18n key 对齐**（见 [migration-workflow.md](migration-workflow.md) §3.5）；**操作列按钮用 flex div + gap 代替 Fragment，避免间距缺失**（见 [Table.md](components/Table.md) §2 列定义示例）；**排序：eview-react 的 `allowSort` 默认 true，源 antd 列未设 `sorter` 的需显式加 `allowSort: false`，否则所有列表头都带排序箭头**（见 [Table.md](components/Table.md) 列定义形状）；**斑马纹：eview-react 的 `enableZebraCrossing` 默认 `true`（开斑马纹），antd Table 默认无斑马纹——源 antd 未开斑马纹（未用 `rowClassName` 注入偶数行类 / 未在 CSS 写 `.ant-table-row-even` 背景 / 未在 ConfigProvider theme 配 stripe）的迁移时显式加 `enableZebraCrossing={false}`，否则迁移后表格凭空多出斑马纹**（见 [Table.md](components/Table.md) §5 API 速查 + [migration-workflow.md](migration-workflow.md) Table 斑马纹 warning）；**外层宽度：eview-react 的 Table 默认给最外层 dom 加行内样式 `width:100%;height:100%;`，在 flex/grid/卡片内嵌等场景会撑破父容器或挤压兄弟元素——源 antd Table 有显式容器宽度（`style.width` / className CSS 设宽）的映射到 eview-react `width` prop，`scroll.x` 直接抛弃不转（eview `width` 是最外层 dom 宽度不是列宽计算/横向滚动阈值概念，实测映射会导致宽度错误），无显式容器宽度的迁移时显式加 `width="unset"` 重置组件库默认行内宽度**（见 [Table.md](components/Table.md) §5 API 速查 + [migration-workflow.md](migration-workflow.md) Table 外层宽度 warning）；**列级 `width` 去除**：源 antd 表有 `scroll`（每列定宽）或全列定宽时，迁移时去掉**非冻结列**的 `columns[].width`（eview-react Table 全列设 `width` 会显示异常，至少一列不设 `width` 自适应剩余空间；冻结列 `freezeCol: true` 保留 `width`）；**机器验证**：步骤 3 `check-table-defaults.cjs` 的 `columnsAllWidth` 项**硬 FAIL**（AST 扫 columns 顶层列对象，全列带 width 即拦，不依赖源项目）（见 [Table.md](components/Table.md) §4 列宽行 + [migration-workflow.md](migration-workflow.md) Table 列宽 warning）；**columns 动态更新：eview-react 的 `enableColumnCompareUpdate` 默认 `false`，更新 `columns` prop 不重新渲染列定义——源 antd 的 `columns` 经常动态变化（条件列/权限列/筛选后列集），迁移时默认显式加 `enableColumnCompareUpdate={true}`**（见 [Table.md](components/Table.md) §5 API 速查 + [migration-workflow.md](migration-workflow.md) Table columns 更新 warning） |
| `Tree` | `Tree` | `treeData`→`data`；节点字段 `title`→`text`、`key`→`id`（`nodeKey="id"` 指定主键字段名，**不是** `fieldNames`）；`checkable`→`enableCheckbox`（**不要用 demo 里的 `checkable`**，不在 API 表）；三套受控状态分离：`selectedKeys`/`onSelect`、`checkedKeys`/`onCheck`、`expandedKeys`/`onExpand`，回调首参是新 keys 数组（**不是** antd 的 `(checkedKeys, info)`）；**`enableMultiSelect` 默认 `true`**，单选导航树必须显式 `enableMultiSelect={false}`（否则 Ctrl 多选会让联动取 `keys[0]` 错乱）；`onExpand` 必须接（只传 `expandedKeys` 不接回调用户点箭头展开不了）；`loadData(itemData, callback)` 异步加载子节点（`isLeaf: false` 显箭头）；`connectLine` 连线、`height` 开虚拟滚动、`ref.findLevelNodes(value)` 搜索定位；父子联动 `disabelCheckAssociated`（官方拼错）；导入 `@nce/eview-react/Tree`（非包壳）；见 [Tree.md](components/Tree.md) |
| `Tabs` / `TabPane` | `Tab` / `TabItem` | **必须 TabItem children 驱动**（`<Tab><TabItem title>内容</TabItem></Tab>`），**禁止 `data`/`items` 属性**（Tab 不接收数组，由业务 `map` 成 TabItem；eview 的 Select/SelectCard/RadioGroup/Steps 等用 `data`，但 **Tab 不用**）；切换回调 `onClick(index,title,event)`（不是 `onChange`）；`draggable` 默认 true 需关；**遍历生成 TabItem 时数据源必须判空兜底**（`tabs?.map(...)` 或 `(tabs || []).map(...)`）——Tab 内部默认接受 TabItem 数组，children 为 `null`/`undefined`/`false`/空会崩溃报错（页面白屏）；见 [Tab.md](components/Tab.md) |
| `Collapse` / `Panel` | `Panel` / `PanelItem` | `defaultActiveKey`/`activeKey`（key 字符串/数组）→ `selectedIndex`（**索引数组**，按 `items` 顺序做 key→index 映射，如 `items=[{key:'1'},{key:'2'}]` + `defaultActiveKey=['1']` → `selectedIndex=[0]`；无 `defaultActiveKey` 时 `selectedIndex=[]`）；`accordion`→`enableMultiExpand={false}`（**语义取反**：antd `accordion=true` 即手风琴，eview `enableMultiExpand=false` 即手风琴）；`onChange(key)`→`onExpand(index,event)`/`onClose(index,event,collapsed)`（key→index 同映射）；`items=[{key,label,children}]`→children `<PanelItem title>`；**禁止用 `PanelItem.expanded` 实现 `defaultActiveKey`/`activeKey`**——`expanded` 是单项非受控初始态、不响应后续切换/联动，受控展开一律走 Panel 的 `selectedIndex`；`closable` 默认 true 要显式 `closable={false}`；见 [Panel.md](components/Panel.md) |
| `List` | 手写或 `Table` | 无导出 |
| `Descriptions` | 手写 KeyValueList | 无导出；见 [handwrite-templates.md](handwrite-templates.md) §3 |
| `Empty` | `Empty` | `type="success"`（成功无数据）/ `"fail"`（失败）；`description` 可放按钮 |
| `Statistic` | 手写 | 无导出；见 [handwrite-templates.md](handwrite-templates.md) §6 |
| `Skeleton` | 手写 | 无导出 |
| `Avatar` | 手写 | 无导出；见 [handwrite-templates.md](handwrite-templates.md) §2 |
| `Badge` | `Badge` | `count`→`content`；`dot`；`status` 五态+`text`；`max`/`showZero` |
| `Tag` | `Tag`（`@/shared/Tag` 适配类包壳） | 导入 `@/shared/Tag`（非 `@nce/eview-react/Tag`）；**`color`/`closable`/`onClose` 保留 antd 写法**（wrapper 内部解析 `color`；自定义 hex→solid 实心背景+白字；`bordered` 接收但忽略）；**`icon={<Icon/>}` 必须改写：把 icon 元素移到 children 最前、不保留 `icon` prop**——antd `<Tag icon={<IconPlusIc*/>}>文字</Tag>` → `<Tag><IconPlusIc*/>文字</Tag>`（eview `iconName` 不渲染组件图标）；antd `closeIcon` 丢弃；eview Tag **原生支持 `closable`+`onClose`**；`Tag.CheckableTag` 仍无对应，用 `Tag`+`onClick`+`color` 切换选中态 |
| `Tooltip` | `TipBox` | 包裹式（`<TipBox content><目标/></TipBox>`）；`direction` 12 方位；`trigger="hover"/"click"/"focus"` |
| `Popover` | `TipBox` | `trigger="click"`；`content` 自定义 |
| `Popconfirm` | `MessageDialog type="confirm"` | `buttons={{ok,cancel}}` 对象；`isOpen` 受控 |
| `Image` | 手写 | 无 Reference |
| `Carousel` | `Carousel` | 内容通过 **children** 直接放元素；prop 改名：`autoplaySpeed`→`autoplayInterval`、`speed`→`transformTime`、`dots`→`indicator`、`arrows`→`hasArrows`、`afterChange`→`onChange(index)`、`infinite`→`repeat`；`initialSlide` 无对应（默认第 0 项）； **默认值反向坑**：eview `hasArrows` 默认 `true` 而 antd `arrows` 默认 `false`，源未写 `arrows` 时必须补 `hasArrows={false}`（否则凭空多出箭头）；见 [Carousel.md](components/Carousel.md) |
| `Card` | 手写或 `Panel` | 见 [handwrite-templates.md](handwrite-templates.md) §1 |
| `Timeline` | `Timeline`（`@/shared/Timeline` 手写） | 导入 `@/shared/Timeline`（scaffold 手写 antd v6 Timeline 兼容件，非 `@nce/eview-react`）；**API 兼容 antd Timeline，调用点近零改动**——`items`/`mode`（`left`/`right`/`alternate`，`left`/`right` 已废弃等价 `start`/`end`）/`reverse`/`pending`/`pendingDot`/`color`（预设 `blue`/`red`/`green`/`gray` + 自定义色值）/`dot`/`icon`/`Timeline.Item` 子元素形态均保留 antd 写法；暗色随 `<html>.dark` + palette token（`--gray-*`/`--blue-50`/`--red-*`/`--mint-*`）自动翻转，无需另写暗色 CSS；见 [Timeline.md](components/Timeline.md) |
| `Comment` | 手写 | 无导出 |
| `Transfer` | 手写 | 导出名 `DoubleSelect` 可能近似，无 Reference |

## 反馈

| antd | eview-react | 关键 API 差异 |
|------|-----------|-------------|
| `Modal` | `Dialog` | `open`→`isOpen`；`footer`→`buttons=[{text,status,onClick}]` 数组；`onClose` 不会自动关闭（需自己 `setIsOpen(false)`）；`size`/`position` |
| `Modal.confirm()` | `MessageDialog` | 七种 `type`；`buttons={{ok,cancel}}` 对象；`isOpen` 受控；`highRisk+hasChecked` 勾选确认 |
| `Drawer` | `Drawer` | `open`→`visible`；`onClose(isShowDrawer)` 不会自动关闭；`placement`/`width`；`destroyOnClose` 默认 false；底部按钮自写 |
| `Alert` | `DivMessage` | `display` 控制（不是 visible）；默认 10s 消失；换 key 重挂；错误用 `enableDisposeTimeOut={false}` 常驻；type 只有 default/success/error/warn |
| `message.*()`（info/success/error/warning/warn/loading） | `DivMessage` | **无命令式 API**，命令式 → 渲染式 `<DivMessage display type=...>`（外层 `position:fixed`+居中定位复刻 antd 顶部浮层，见 [DivMessage.md](components/DivMessage.md) §2）。**type 映射**：`message.info()`→`type="default"`（**不是 info**）、`message.success()`→`type="success"`、`message.error()`→`type="error"`、`message.warning()`/`message.warn()`→`type="warn"`、`message.loading()`→`type="default"`+`enableDisposeTimeOut={false}` 常驻（或用 `Loading`）。DivMessage type 枚举仅 `default/success/error/warn`，**无 `info`/`warning`**，写 `type="info"` 即错。**机器验证**：步骤 3 `check-divmessage.cjs` 扫 `type=` 非枚举值 + 残留命令式 `message.xxx(` 调用，硬 FAIL——见 [§4.20](migration-workflow.md) |
| `notification` | `DivMessage` | 同上 |
| `Spin` | `Loading` | `isOpen`；`type="global"/"local"/"micro"`；local 需父容器 `position:relative`；`Loader` 是同一组件 |
| `Result` | `Empty type="success"` + 手写 | `description` 放标题+副标题+按钮；见 [handwrite-templates.md](handwrite-templates.md) §5 |
| `Progress` | 手写 | 无导出；见 [handwrite-templates.md](handwrite-templates.md) §8 |

## 布局与导航

| antd | eview-react | 关键 API 差异 |
|------|-----------|-------------|
| `Layout` / `Header` / `Sider` / `Content` | 手写 CSS 布局 | 见 [handwrite-templates.md](handwrite-templates.md) §4 |
| `Menu mode="inline"` / 默认垂直 | `Accordion` | **仅垂直菜单转 Accordion**（`mode="inline"` 或默认垂直）；`items`→`data`（`key`/`label`→`value`/`title`，**嵌套 `children` 里的子项也要逐层映射，勿保留 antd 字段名**）；`selectedKeys` 数组→`selectedValue` 单 string；`onClick({key})`→`onClick(node)`（取 `node.value`，只叶子才选中）；`inlineCollapsed`→`expanded={true}`+`enableExpand={true}`+`hideIcons={false}`（bare `inlineCollapsed` 恒收起，硬编码 `expanded={true}`、不接 `onExpand`/state；⚠️ `expanded={true}`=收起语义反转；仅 antd 源 `inlineCollapsed={someState}` 动态收起才接 `expanded={collapsed}`+`onExpand={(flag)=>setCollapsed(!flag)}`）；**迁移默认必加 `hideTitleBar` + `hideIcons`（单层平铺 `hideIcons={true}`、可收起导航 `hideIcons={false}`，漏配样式错乱，见 Accordion.md §10）**；单层平铺菜单用单层 `data` 无 `children` + `enableExpand={false}` + `hideIcons={true}` + `hideTitleBar`（见 [Accordion.md](components/Accordion.md) §2/§10）；**⚠️ 导入 `@/shared/Accordion`（包壳，非 `@nce/eview-react/Accordion`）**；见 [Accordion.md](components/Accordion.md) |
| `Menu mode="horizontal"` | 手写横向菜单 | **横向菜单不转 Accordion**——eview-react 无横向菜单对应组件，按 [handwrite-templates.md](handwrite-templates.md) §9 手写（横排 + 选中态高亮 + hover 子菜单下拉用 `DropDown` + disabled/danger/icon/divider 全支持，对齐 antd horizontal Menu 能力）；items 字段沿用 antd 形态（`{ key, label, icon, disabled, danger, children, type }`），模板内部消化，调用点近零改动 |
| `Dropdown` | `DropDown` | `menu.items`→`data`（`key`→`value`，`label`→`text`）；`disabled` 保留不变（DropDown 用正确拼写 `disabled`，非 `disable`）；`onClick({key})`/`menu.onClick`→`onItemClick(item, event)`（首参是菜单项不是 event，`item.value`/`item.text`，**`value=0` 有效不能用 `if(item.value)` 判缺失**）；**不支持 `children`/`submenus` 多级子菜单——DropDown 仅一级**，源 antd 多级菜单（项 `children`）需拍平为一级（`label:true` 做分组标题/分割线）或拆成多个菜单；`trigger` 数组（`['click']`）→ 单个字符串 `'click'`/`'hover'`；`placement`（`bottomRight` 等）→ `position`（`left`/`right`/`auto`）+ `popupDirection`（`top`/`bottom`/`auto`）；`open`/`onOpenChange` 不存在（展开由组件内部管理，`onDropDown(display)`/`onClosePopup()` 仅作通知不能驱动显隐）；默认 children 模式包裹触发器（`<DropDown data><Button/></DropDown>`，不用 `text` prop）；`size` 枚举一致可透传；见 [DropDown.md](components/DropDown.md) |
| `Breadcrumb` | `Crumbs` | **`items`→`data`**（prop 重命名，勿保留 `items=`/`item=`）；**项字段 `href`/`path`→`url`**（`title` 两边同名不用改，但别因此漏改 `href`/`path`）；**`separator`→`seprator`**（eview 官方 API 即拼错的 seprator，将错就错，正确英文 separator 残留即未转）；最后一项不传 `url` 即当前页；`onClick(data,event)` 组件级（非每项 onClick）；**`<Breadcrumb.Item>xxx</Breadcrumb.Item>` JSX 子元素形态→拍平 `data=[{title:'xxx'}]` 数组**；⚠️ 导入 `@/shared/Crumbs`（包壳，非 `@nce/eview-react/Crumbs`）；见 [Crumbs.md](components/Crumbs.md) |
| `Affix` | 手写 `position:sticky` | 无对应 |
| `BackTop` | 手写 | 无对应 |
| `Row` / `Col` | 手写 flex/grid | eview-react 有 `Row`/`Col` 导出名但无 Reference |
| `Steps` | `Steps` | `current`→`currentStep`（对应 `data[].value` 不是下标）；`items`→`data=[{text,value}]`；`onClick(index)` 只允许回跳；`size` 原生支持 `'mini' \| 'small' \| 'middle' \| 'large'`（比通用三档多 `mini`）；**antd dot（圆点）形态迁移用 `size="mini"`**（eview-react Steps 无 `type="dot"`）；导入 `@nce/eview-react/Steps`（非包壳） |

## 图标

| antd / 源 | eview-react | 关键差异 |
|------|-----------|---------|
| `<IconPlus name="ic_public_search" size={14} />` | `import { IconPlusIcPublicSearch } from '@hui/icon-plus'` + `<IconPlusIcPublicSearch iconSize={14} iconColor={['currentcolor']} />` | 源 `<IconPlus name>` 的 name 是完整 `ic_<domain>_<rest>` 标识符，经 `normalizeIconPlusName` 公式直算即真实导出名（`ic_public_search`→`IconPlusIcPublicSearch`）；`size`→`iconSize`、`variant`→`type`（**查表映射非原样透传**：源 variant `lined`/`filled`/`two-tone`/`circle`/`square` 映射到 icon+ type `lined`/`filled`/`lined-twotone`/`round-bg`/`square-bg`，`lined` 默认省略不挂；禁原样写 `type="circle"`/`type="square"`/`type="two-tone"`）、`color`→`iconColor`（恒为数组，无 color 传 `['currentcolor']`）；转换跑 `match-icons.cjs --apply`。见 [Icon.md](components/Icon.md) 名解析段 |
| `<Icon src="./public/uploads/icons/x.svg" size="1rem" />` | 原样搬入：`import Icon from '@/shared/Icon'` + `<Icon src="/uploads/icons/x.svg" size="1rem" />` | CSS-mask SVG 组件（`<span>` + `backgroundColor: currentColor` + `maskImage`），暗色自动跟随；SVG 文件拷到 `public/uploads/icons/`，src 路径重写 `./public/uploads/`→`/uploads/`；**不转 icon+**。见 [Icon.md](components/Icon.md) SVG 段 |
| `@ant-design/icons` | `@hui/icon-plus` 按需引入 | `import { IconPlusIcPublicSearch } from '@hui/icon-plus'`；`type="filled"`（或 `lined-twotone`/`filled-twotone`/`round-bg`/`square-bg`，`lined` 默认省略）换风格；`iconColor` 换色（支持 CSS 变量）；`iconSize` 尺寸（支持rem、px、数字）；源已禁用（恒 `[]`、基本不触发），残留由 `check-imports.cjs` ICONS_RESIDUAL 拦——antd 图标名不是 icon+ 标识符、无 name 可喂 `normalizeIconPlusName` 公式，是**唯一非公式类别**，按业务场景对照 `@hui/icon-plus` 真实导出名替换（收口到本行，不与 IconPlus 公式路径混用、不外溢为通用兜底）。见 [Icon.md](components/Icon.md) |
| 可点击图标 | `<IconPlusIc* onClick={fn} title="…" />` 直接挂 icon+ | `IconButton` 已弃用——给 icon+ 挂 `onClick`+原生 `title`（hover）是目标态；不要退化成原生 `<button>+<Icon>` |

> 图标分两类：**SVG**（`<Icon src>`，CSS-mask 原样搬入）与 **IconPlus**（`<IconPlus name="ic_...">`，转 `@hui/icon-plus` 静态 import，名经 `normalizeIconPlusName` 公式直算）。scaffold `src/shared/Icon` 是 CSS-mask SVG 组件（与源 `<Icon src>` 同构）。残留 `<IconPlus name>` 站点 = 未转换缺陷，由 `check-icon-plus.cjs` 硬 FAIL 拦截。详见 [Icon.md](components/Icon.md)。

## 附表一：属性拼写异常速查

> 与 `build-migration-plan.cjs` 写入 `.umd-conversion.json` 的 `globalRef.spellingAnomalies` 内容一致（以机器版为准）。**注意：`disable` 仅 SelectCard/FileUpload/PopUpMenu 三组件使用；Toggle/Button/Checkbox/Radio 等多数组件仍用 `disabled` 正确拼写，不要误改。**

| eview 属性 | antd 习惯写法 | 组件 | 说明 |
|-----------|--------------|------|------|
| `seprator` | `separator` | Crumbs | 官方拼错，将错就错，写正确拼写 `separator` 即未迁移 |
| `taggledChildren` | `toggledChildren` | Toggle | 官方拼错 |
| `disable` | `disabled` | SelectCard / FileUpload / PopUpMenu | 仅这三组件用 `disable`；其余组件仍用 `disabled`，勿误改 |
| `status` | `type` | Button | `type="primary"` → `status="primary"` |
| `defaultLabel` | `placeholder` | Select | 仅 `@/shared/Select` 转；InputSelect/MultipleSelect 保留 `placeholder`，勿转 |
| `toggled` | `checked` | Toggle | |
| `iconSize` | `size` | icon-plus | 支持rem/px/数字 |

## 附表二：回调签名差异速查

> 与 `globalRef.callbackSignatures` 内容一致（以机器版为准）。共同规律：**第一个参数通常是值不是 event**。

| 组件 | 回调签名 | 说明 |
|------|---------|------|
| TextField | `onChange(value, oldValue, event)` | 首参是值不是 event |
| Select | `onChange(value, oldValue, text, oldText, event)` | 五参 |
| TextArea | `onChange(targetValue, value, event)` | |
| MultipleSelect | `onChange(value[], changeValue[], event)` | 首参全部选中、次参本次变化项 |
| SearchInput | `onSearch(value)` | 值变化也触发，需防抖 |
| Button | `onClick(event, additionalData)` | 第二参是业务数据 |
| Tab | `onClick(index, title, event)` | 不是 onChange |
| Toggle | `onToggle(value)` | |
| Spinner | `onChange(value)` | 只在有效值触发 |
| Checkbox | `onChange(value, checked, event, additionalData)` | |
| Radio | `onChange(value, event)` | 参数顺序有冲突，用兼容写法 |
| DragInput | `onChange(value[])` | value 永远是数组 |
| TreeSelector | `onChange(value: string\|string[], checkedKeys?)` | 首参是 id |
| DatePicker | `onChange(dateString, date?, target?, dstDate?)` | 首参是字符串非 dayjs 对象——与 antd `(date, dateString)` 顺序相反，须换序；range 模式 target 为 from/to；value 类型 dayjs→native Date 须 `.toDate()` |
