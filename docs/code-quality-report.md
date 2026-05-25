# 代码质量审查报告 (Code Quality Audit Report)

本报告针对 **Multica Agent Runtime** 项目中 v5、v6、v7 完成的模块进行代码质量审查。审查重点覆盖 `TODO/FIXME/HACK` 注释、硬编码字符串、未使用 import/变量、TypeScript 类型安全、重复代码以及关键逻辑缺陷。

---

## 一、 TODO / FIXME / HACK 审查
- **审查结果**：全项目检索中未发现包含 `TODO`、`FIXME` 或 `HACK` 的代码注释。这表明在 v5/v6/v7 版本合并前，开发团队已对遗留临时注释进行了相对彻底的清理。
- **潜在风险**：缺乏这些标识也可能导致一些原本需要后续优化或存在已知局限性的逻辑（如部分硬编码系数或未完成的模块扩展）未被明示。

---

## 二、 硬编码字符串审查
- **审查情况**：
  在 `src/components/RelationsNetwork.tsx`、`src/components/TutorialGuide.tsx`、`src/components/SaveManager.tsx` 等 UI 组件中，大量硬编码了中文字符串作为展示文案（例如：“团队人数不足，无法形成社交网络。”、“知音”、“死敌”、“开启自动保存”、“新建游戏”等）。
- **影响评估**：
  这会导致项目在需要支持多语言（i18n）国际化时面临极高的重构成本，因为所有界面文案都深度耦合在 JSX 渲染逻辑中。
- **改善建议**：
  应引入 `react-i18next` 等国际化方案，将中文字符串提取到统一的本地化 JSON 资源文件（例如 `locales/zh-CN.json`）中。

---

## 三、 未使用 Import & 变量 / 死代码审查
1. **Fast Refresh 规则违反 (`react-refresh/only-export-components`)**
   - **位置**：`src/components/TutorialGuide.tsx`
   - **问题**：该文件导出了辅助函数 `getTutorialStepText`，同时又导出了 React 组件 `TutorialGuide`。这违反了 Vite React 插件的 Fast Refresh 规范，会在开发环境下导致 Fast Refresh 失效（页面完全重载而不是局部热更新）。
   - **改善建议**：应将 `getTutorialStepText` 移至单独的逻辑文件或作为非导出局部函数。
2. **遗留的单槽位存档死代码**
   - **位置**：`src/domain/gameEngine.ts` 中第 143-171 行
   - **问题**：`saveGame`、`loadGame` 和 `clearSave` 三个函数是基于旧版 `ai_manager_tycoon_save_v2` 单槽位存档系统的逻辑。随着 v5 中多槽位存档系统（3 手动 + 1 自动）的全面落地，这些函数在 `/src` 目录下没有任何调用者，属于已弃用的死代码。
   - **改善建议**：由于存档已全面迁移，应彻底移除这部分冗余逻辑，保持代码库的精简。

---

## 四、 TypeScript 类型安全审查
- **未限制的 `any` 类型**：
  - **位置**：`src/domain/saveSystem.ts:217`
  - **问题**：`migrateSaveData(oldData: any): SaveData` 函数的形参显式指定为了 `any` 并使用 `// eslint-disable-next-line @typescript-eslint/no-explicit-any` 屏蔽了 Lint 警告。这导致解析老版本存档数据（如 `oldData.gameState` 或 `oldData.relationships`）时，IDE 没有任何类型提示且编译期无法拦截属性访问错误。
  - **改善建议**：应使用 `unknown` 类型，并借助 `zod` 或手动类型守卫进行运行时类型安全检验，或者将其声明为描述旧版存档结构的偏类型（例如 `Partial<SaveData>` 或 `Record<string, unknown>`）。

---

## 五、 重复代码审查
1. **本地存储缓存机制的重复实现**：
   - **位置**：`src/domain/gameEngine.ts`（第 121-140 行）和 `src/domain/saveSystem.ts`（第 44-63 行）。
   - **问题**：两处分别独立实现了基于 `Map` 结构的 LocalStorage 缓存封装方法 `cachedGetItem`、`cachedSetItem` 和 `cachedRemoveItem`。两套方法逻辑完全一致，属于冗余代码。
   - **改善建议**：将 LocalStorage 缓存操作抽取为 `src/utils/storage.ts` 工具模块供两处复用。
2. **槽位卡片及操作确认的重复结构**：
   - **位置**：`src/components/SaveManager.tsx`
   - **问题**：手动槽位卡片的逻辑与自动槽位卡片的逻辑具有很高的相似性，且三处新建、保存、覆盖等操作的弹窗确认机制和处理流存在重复定义。
   - **改善建议**：建议将 `SaveSlotCard` 提炼为独立子组件以优化 JSX 结构。

---

## 六、 关键逻辑缺陷审查
1. **核心缺陷：团队合作加成乘数应用错误 (严重 Bug)**
   - **位置**：`src/App.tsx:209`
   - **代码**：`result.project.progress = Math.round(result.project.progress * collabMultiplier);`
   - **描述**：
     `result.project.progress` 代表的是**整个项目的累计百分比进度**。然而，两名工程师之间的关系产生的 `collabMultiplier`（合作倍数）应该仅对**本回合产生的增量进度（即 `progressDelta`）**产生作用。
     目前的代码是将合作加成乘在项目的累计进度上。如果这回合的合作倍数是 1.2，原本 80% 的累计进度会瞬间被放大到 96%；若下回合更换为关系糟糕（倍数 0.8）的团队，且本回合产生了 5 点原始进度，则项目进度反而缩水到 `(96 + 5) * 0.8 = 81%`。这导致项目进度忽高忽低、可能倒退、甚至可能多次重复触发项目完成逻辑。
   - **修复建议**：
     应将合作加成在 `runSprint` 内部计算 `progressDelta` 时或在 `executeSprint` 更新累计进度前，直接乘以 `progressDelta`（本轮增量）：
     ```typescript
     const actualProgressDelta = Math.round(result.progressDelta * collabMultiplier);
     result.project.progress = Math.min(project.maxProgress, project.progress + actualProgressDelta);
     ```
2. **死运算：无持久化副作用的元数据更新**
   - **位置**：`src/domain/saveSystem.ts:109-126` 在 `saveToSlot` 中
   - **代码**：
     ```typescript
     const metadataList = getSaveSlotsMetadata();
     const existingIndex = metadataList.findIndex(m => m.id === slotId);
     // ... 构造并修改 metadataList 数组
     ```
   - **描述**：
     在保存槽位时，函数调用了 `getSaveSlotsMetadata()` 来获取所有槽位的元数据，并更新了获取到的 `metadataList`。但是，**此处的 `metadataList` 从未被保存回 localStorage 中**，而是作为一个局部变量在函数执行完后被丢弃。
     由于 `getSaveSlotsMetadata()` 本身就是通过动态遍历各个槽位的 JSON 数据来组装出元数据列表的，因此这里的数组检索与就地修改完全是没有任何作用的死运算。
   - **修复建议**：
     可以直接删除 `saveToSlot` 中 109-126 行对 `metadataList` 的这一冗余读取和修改操作。
3. **关系网络组件渲染警告与潜在 UI 缺陷**
   - **位置**：`src/components/RelationsNetwork.tsx:39-54`
   - **描述**：
     - 在渲染工程师社交关系图谱时，外层 `.map` 嵌套里层 `.map` 会产生一个 React element 的嵌套数组，由于外层返回的嵌套数组没有定义 `key`，在开发环境控制台会抛出 `Each child in a list should have a unique "key" prop` 的渲染警告。
     - 若 `relations` 数组长度大于 0（有关系定义），但由于每个关系的具体分值都小于 10（未达显式阈值）而被 `if (Math.abs(score) < 10) return null;` 过滤掉，这会导致整个网格不渲染任何内容。由于 `relations.length !== 0`，底部兜底条件 `relations.length === 0 && ...` 也不会被激活，用户将只看到一个完全空白的框，没有任何文字提示。
   - **修复建议**：
     - 应该使用 `unlockedAgents.flatMap` 或在渲染前先过滤并组装好关系列表，为外层渲染组件提供唯一的 `key`。
     - 统计实际大于 10 分的显式关系数量，若该数量为 0，则展示兜底空状态文案。
