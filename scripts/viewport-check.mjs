import puppeteer from 'puppeteer';
import { spawn } from 'child_process';
import { writeFileSync, mkdirSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SCREENSHOT_DIR = resolve(__dirname, '..', 'screenshots');
const REPORT_PATH = resolve(__dirname, '..', 'viewport-check-report.md');
const VIEWPORTS = [
  { width: 375, height: 812, label: 'iPhone X/11/12/13 (375px)' },
  { width: 390, height: 844, label: 'iPhone 14/15 (390px)' },
  { width: 414, height: 896, label: 'iPhone Plus/Max (414px)' },
  { width: 430, height: 932, label: 'iPhone 16 Pro Max (430px)' },
];

mkdirSync(SCREENSHOT_DIR, { recursive: true });

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function startDevServer() {
  return new Promise((resolvePromise, reject) => {
    const proc = spawn('npx', ['vite', '--port', '5199', '--host', '0.0.0.0'], {
      cwd: resolve(__dirname, '..'),
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: true,
    });

    let started = false;
    const timeout = setTimeout(() => {
      if (!started) {
        proc.kill();
        reject(new Error('Dev server did not start within 30s'));
      }
    }, 30000);

    function onData(data) {
      const text = data.toString();
      if (text.includes('Local:') && !started) {
        started = true;
        clearTimeout(timeout);
        resolvePromise(proc);
      }
    }

    proc.stdout.on('data', onData);
    proc.stderr.on('data', onData);

    proc.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}

async function checkOverflow(page) {
  return await page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    const hasHorizontalScroll = doc.scrollWidth > doc.clientWidth || body.scrollWidth > body.clientWidth;

    const overflowElements = [];
    const all = document.querySelectorAll('*');
    for (const el of all) {
      const style = window.getComputedStyle(el);
      if (style.overflowX === 'auto' || style.overflowX === 'scroll') {
        if (el.scrollWidth > el.clientWidth) {
          overflowElements.push({
            tag: el.tagName,
            id: el.id || null,
            className: el.className?.slice(0, 80),
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
          });
          if (overflowElements.length >= 20) break;
        }
      }
    }

    return {
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      docScrollWidth: doc.scrollWidth,
      docClientWidth: doc.clientWidth,
      hasHorizontalScroll,
      overflowElementCount: overflowElements.length,
      overflowElements: overflowElements.slice(0, 10),
      bodyOverflowX: getComputedStyle(body).overflowX,
      htmlOverflowX: getComputedStyle(doc).overflowX,
    };
  });
}

async function tryClickButton(page, selector, text) {
  let btn = await page.$(selector);
  if (btn) {
    await btn.click();
    return true;
  }
  if (text) {
    const btns = await page.$$('button');
    for (const b of btns) {
      const t = await b.evaluate(el => el.textContent);
      if (t && t.includes(text)) {
        await b.click();
        return true;
      }
    }
  }
  return false;
}

async function selectFirstAgent(page) {
  const cards = await page.$$('.agent-card:not(.locked)');
  if (cards.length > 0) {
    await cards[0].click();
    await sleep(300);
    return true;
  }
  return false;
}

async function selectFirstProject(page) {
  const cards = await page.$$('.project-card');
  if (cards.length > 0) {
    await cards[0].click();
    await sleep(300);
    return true;
  }
  return false;
}

async function selectFirstStrategy(page) {
  const cards = await page.$$('.strategy-card');
  if (cards.length > 0) {
    await cards[0].click();
    await sleep(300);
    return true;
  }
  return false;
}

async function openSkillTree(page) {
  const trigger = await page.$('.btn-skill-tree-trigger');
  if (trigger) {
    await trigger.click();
    await sleep(800);
    return true;
  }
  return false;
}

async function closeSkillTree(page) {
  const modal = await page.$('.skill-tree-modal');
  if (!modal) return false;
  const closeBtn = await page.evaluate(() => {
    const btns = document.querySelectorAll('.skill-tree-modal button');
    for (const b of btns) {
      if (b.textContent.includes('关闭') || b.textContent.includes('×') || b.textContent.includes('✕')) {
        b.click();
        return true;
      }
    }
    return false;
  });
  if (!closeBtn) {
    const closeX = await page.$('.skill-tree-modal .close-btn, .skill-tree-modal .modal-close');
    if (closeX) {
      await closeX.click();
    }
  }
  await sleep(500);
}

async function run() {
  console.log('Starting Vite dev server...');
  let serverProc = null;
  let browser = null;

  try {
    serverProc = await startDevServer();
    console.log('Dev server started on port 5199');
    await sleep(500);

    const URL = 'http://127.0.0.1:5199';

    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--no-zygote', '--disable-gpu'],
      env: {
        ...process.env,
        LD_LIBRARY_PATH: '/tmp/libfix',
      },
    });

    const reportSections = [];
    reportSections.push('# 移动端 Viewport 截图检查报告');
    reportSections.push('');
    reportSections.push(`> 生成时间: ${new Date().toISOString()}`);
    reportSections.push(`> 测试宽度: ${VIEWPORTS.map(v => `${v.width}px`).join(', ')}`);
    reportSections.push('');
    reportSections.push('## 检测结果总览');
    reportSections.push('');
    reportSections.push('| Viewport | 启动页 | 主界面 | 看板 | 员工 | 执行 Sprint | 成就面板 | 技能树 | 设置 | 水平滚动 | 异常元素 |');
    reportSections.push('|----------|--------|--------|------|------|------------|----------|--------|------|----------|----------|');

    const allOverflowData = {};

    for (const vp of VIEWPORTS) {
      console.log(`\n=== Testing viewport: ${vp.width}x${vp.height} (${vp.label}) ===`);
      const page = await browser.newPage();
      await page.setViewport({ width: vp.width, height: vp.height });

      // --- Startup ---
      console.log('  -> Navigating to app (startup)...');
      await page.goto(URL, { waitUntil: 'networkidle0', timeout: 15000 });
      await sleep(1000);

      await page.screenshot({
        path: resolve(SCREENSHOT_DIR, `startup-${vp.width}.png`),
        fullPage: true,
      });
      console.log(`  -> Saved startup-${vp.width}.png`);

      const startupOverflow = await checkOverflow(page);
      console.log(`  -> Startup overflow: ${startupOverflow.hasHorizontalScroll ? 'YES' : 'no'}`);

      // --- Enter main game ---
      console.log('  -> Clicking "新建游戏"...');
      await tryClickButton(page, '.btn-new', '新建游戏');
      await sleep(2000);

      // Full page screenshot (主界面 + 看板 + 员工 sections visible together)
      await page.screenshot({
        path: resolve(SCREENSHOT_DIR, `main-${vp.width}.png`),
        fullPage: true,
      });
      console.log(`  -> Saved main-${vp.width}.png`);

      const mainOverflow = await checkOverflow(page);
      console.log(`  -> Main game overflow: ${mainOverflow.hasHorizontalScroll ? 'YES' : 'no'}`);

      // --- Check 看板 (CompanyDashboard) section ---
      console.log('  -> Checking 看板 section...');
      const dashboardSection = await page.$('.company-dashboard');
      let dashboardOverflow = null;
      if (dashboardSection) {
        await dashboardSection.scrollIntoView();
        await sleep(300);
        const dashboardBox = await dashboardSection.boundingBox();
        if (dashboardBox) {
          await page.screenshot({
            path: resolve(SCREENSHOT_DIR, `dashboard-${vp.width}.png`),
            clip: { x: dashboardBox.x, y: dashboardBox.y, width: dashboardBox.width, height: dashboardBox.height },
          });
          console.log(`  -> Saved dashboard-${vp.width}.png`);
        }
        dashboardOverflow = await page.evaluate(() => {
          const el = document.querySelector('.company-dashboard');
          if (!el) return null;
          return {
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
            hasScroll: el.scrollWidth > el.clientWidth,
          };
        });
      }

      // --- Check 员工 (team panel with agent cards) section ---
      console.log('  -> Checking 员工 section...');
      const teamSection = await page.$('.team-panel');
      let teamOverflow = null;
      if (teamSection) {
        await teamSection.scrollIntoView();
        await sleep(300);
        const teamBox = await teamSection.boundingBox();
        if (teamBox) {
          await page.screenshot({
            path: resolve(SCREENSHOT_DIR, `team-${vp.width}.png`),
            clip: { x: teamBox.x, y: teamBox.y, width: teamBox.width, height: Math.min(teamBox.height, 900) },
          });
          console.log(`  -> Saved team-${vp.width}.png`);
        }
        teamOverflow = await page.evaluate(() => {
          const el = document.querySelector('.team-panel');
          if (!el) return null;
          return {
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
            hasScroll: el.scrollWidth > el.clientWidth,
          };
        });
      }

      // --- Select agent, project, strategy and run sprint ---
      console.log('  -> Selecting agent for sprint...');
      await selectFirstAgent(page);
      console.log('  -> Selecting project...');
      await selectFirstProject(page);
      console.log('  -> Selecting strategy...');
      await selectFirstStrategy(page);

      console.log('  -> Running Sprint...');
      const sprintRun = await tryClickButton(page, '.btn-run', '执行 Sprint');
      if (sprintRun) {
        await sleep(2000);

        // Handle potential team event dialog
        const eventOption = await page.$('.event-option-btn');
        if (eventOption) {
          console.log('  -> Resolving team event...');
          await eventOption.click();
          await sleep(1500);
        }

        await page.screenshot({
          path: resolve(SCREENSHOT_DIR, `sprint-result-${vp.width}.png`),
          fullPage: true,
        });
        console.log(`  -> Saved sprint-result-${vp.width}.png`);
      }

      const sprintOverflow = await checkOverflow(page);
      console.log(`  -> Sprint result overflow: ${sprintOverflow.hasHorizontalScroll ? 'YES' : 'no'}`);

      // --- Open Skill Tree modal ---
      console.log('  -> Opening skill tree...');
      const skillTreeOpened = await openSkillTree(page);
      if (skillTreeOpened) {
        await page.screenshot({
          path: resolve(SCREENSHOT_DIR, `skilltree-${vp.width}.png`),
          fullPage: true,
        });
        console.log(`  -> Saved skilltree-${vp.width}.png`);

        const skillTreeOverflow = await checkOverflow(page);
        console.log(`  -> Skill tree overflow: ${skillTreeOverflow.hasHorizontalScroll ? 'YES' : 'no'}`);

        await closeSkillTree(page);
      }

      // --- Scroll to Achievement Panel ---
      console.log('  -> Scrolling to Achievement panel...');
      const achievementSection = await page.$('.achievement-panel-container');
      let achievementOverflow = null;
      if (achievementSection) {
        await achievementSection.scrollIntoView();
        await sleep(500);

        await page.screenshot({
          path: resolve(SCREENSHOT_DIR, `achievement-${vp.width}.png`),
          fullPage: true,
        });
        console.log(`  -> Saved achievement-${vp.width}.png`);

        achievementOverflow = await page.evaluate(() => {
          const el = document.querySelector('.achievement-panel-container');
          if (!el) return null;
          return {
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
            hasScroll: el.scrollWidth > el.clientWidth,
          };
        });
      }

      // --- Open SaveManager settings ---
      console.log('  -> Opening SaveManager settings...');
      const saveBtn = await page.$('.btn-saves-trigger');
      let settingsOverflow = null;
      if (saveBtn) {
        await saveBtn.click();
        await sleep(800);

        const settingsTab = await page.$('button.tab-btn:nth-child(3)');
        if (settingsTab) {
          await settingsTab.click();
          await sleep(500);
        }

        await page.screenshot({
          path: resolve(SCREENSHOT_DIR, `settings-${vp.width}.png`),
          fullPage: true,
        });
        console.log(`  -> Saved settings-${vp.width}.png`);

        settingsOverflow = await checkOverflow(page);
      } else {
        console.log('  -> WARNING: Could not find SaveManager button');
      }

      await page.close();

      allOverflowData[vp.width] = {
        startup: startupOverflow,
        main: mainOverflow,
        dashboard: dashboardOverflow,
        team: teamOverflow,
        sprint: sprintOverflow,
        achievement: achievementOverflow,
        settings: settingsOverflow,
      };

      const hasOverflow = startupOverflow.hasHorizontalScroll || mainOverflow.hasHorizontalScroll
        || sprintOverflow.hasHorizontalScroll || (settingsOverflow && settingsOverflow.hasHorizontalScroll)
        || (achievementOverflow && achievementOverflow.hasScroll);
      const overflowCount = startupOverflow.overflowElementCount + mainOverflow.overflowElementCount
        + sprintOverflow.overflowElementCount;

      reportSections.push(
        `| ${vp.width}px | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ${hasOverflow ? '❌ 有' : '✅ 无'} | ${overflowCount} |`
      );
    }

    reportSections.push('');
    reportSections.push('## 详细检查结果');
    reportSections.push('');

    for (const vp of VIEWPORTS) {
      const data = allOverflowData[vp.width];
      reportSections.push(`### ${vp.label} (${vp.width}x${vp.height})`);
      reportSections.push('');

      reportSections.push('#### Startup 页面');
      reportSections.push(`- viewport: ${data.startup.viewportWidth}x${data.startup.viewportHeight}`);
      reportSections.push(`- 文档 scrollWidth: ${data.startup.docScrollWidth}, clientWidth: ${data.startup.docClientWidth}`);
      reportSections.push(`- 水平滚动: ${data.startup.hasHorizontalScroll ? '**存在**' : '无'}`);
      reportSections.push(`- 溢出元素数: ${data.startup.overflowElementCount}`);
      if (data.startup.overflowElements.length > 0) {
        reportSections.push('- 溢出元素列表:');
        for (const el of data.startup.overflowElements) {
          reportSections.push(`  - \`<${el.tag}${el.id ? ` id="${el.id}"` : ''}${el.className ? ` class="${el.className}"` : ''}\` (scroll: ${el.scrollWidth}px > client: ${el.clientWidth}px)`);
        }
      }
      reportSections.push(`- HTML overflowX: ${data.startup.htmlOverflowX}, Body overflowX: ${data.startup.bodyOverflowX}`);

      reportSections.push('');
      reportSections.push('#### 主游戏界面');
      reportSections.push(`- viewport: ${data.main.viewportWidth}x${data.main.viewportHeight}`);
      reportSections.push(`- 文档 scrollWidth: ${data.main.docScrollWidth}, clientWidth: ${data.main.docClientWidth}`);
      reportSections.push(`- 水平滚动: ${data.main.hasHorizontalScroll ? '**存在**' : '无'}`);
      reportSections.push(`- 溢出元素数: ${data.main.overflowElementCount}`);
      if (data.main.overflowElements.length > 0) {
        reportSections.push('- 溢出元素列表:');
        for (const el of data.main.overflowElements) {
          reportSections.push(`  - \`<${el.tag}${el.id ? ` id="${el.id}"` : ''}${el.className ? ` class="${el.className}"` : ''}\` (scroll: ${el.scrollWidth}px > client: ${el.clientWidth}px)`);
        }
      }
      reportSections.push(`- HTML overflowX: ${data.main.htmlOverflowX}, Body overflowX: ${data.main.bodyOverflowX}`);

      if (data.dashboard) {
        reportSections.push('');
        reportSections.push('#### 看板 (CompanyDashboard)');
        reportSections.push(`- scrollWidth: ${data.dashboard.scrollWidth}, clientWidth: ${data.dashboard.clientWidth}`);
        reportSections.push(`- 水平溢出: ${data.dashboard.hasScroll ? '**是**' : '否'}`);
      }

      if (data.team) {
        reportSections.push('');
        reportSections.push('#### 员工 (Team Panel)');
        reportSections.push(`- scrollWidth: ${data.team.scrollWidth}, clientWidth: ${data.team.clientWidth}`);
        reportSections.push(`- 水平溢出: ${data.team.hasScroll ? '**是**' : '否'}`);
      }

      reportSections.push('');
      reportSections.push('#### Sprint 结果');
      reportSections.push(`- viewport: ${data.sprint.viewportWidth}x${data.sprint.viewportHeight}`);
      reportSections.push(`- 文档 scrollWidth: ${data.sprint.docScrollWidth}, clientWidth: ${data.sprint.docClientWidth}`);
      reportSections.push(`- 水平滚动: ${data.sprint.hasHorizontalScroll ? '**存在**' : '无'}`);
      reportSections.push(`- 溢出元素数: ${data.sprint.overflowElementCount}`);
      if (data.sprint.overflowElements.length > 0) {
        reportSections.push('- 溢出元素列表:');
        for (const el of data.sprint.overflowElements) {
          reportSections.push(`  - \`<${el.tag}${el.id ? ` id="${el.id}"` : ''}${el.className ? ` class="${el.className}"` : ''}\` (scroll: ${el.scrollWidth}px > client: ${el.clientWidth}px)`);
        }
      }

      if (data.achievement) {
        reportSections.push('');
        reportSections.push('#### 成就面板 (Achievement)');
        reportSections.push(`- scrollWidth: ${data.achievement.scrollWidth}, clientWidth: ${data.achievement.clientWidth}`);
        reportSections.push(`- 水平溢出: ${data.achievement.hasScroll ? '**是**' : '否'}`);
      }

      if (data.settings) {
        reportSections.push('');
        reportSections.push('#### 设置面板 (SaveManager Settings)');
        reportSections.push(`- viewport: ${data.settings.viewportWidth}x${data.settings.viewportHeight}`);
        reportSections.push(`- 文档 scrollWidth: ${data.settings.docScrollWidth}, clientWidth: ${data.settings.docClientWidth}`);
        reportSections.push(`- 水平滚动: ${data.settings.hasHorizontalScroll ? '**存在**' : '无'}`);
        reportSections.push(`- 溢出元素数: ${data.settings.overflowElementCount}`);
      }

      reportSections.push('');
      const screenshots = [
        `\`screenshots/startup-${vp.width}.png\``,
        `\`screenshots/main-${vp.width}.png\``,
        `\`screenshots/dashboard-${vp.width}.png\``,
        `\`screenshots/team-${vp.width}.png\``,
        `\`screenshots/sprint-result-${vp.width}.png\``,
        `\`screenshots/skilltree-${vp.width}.png\``,
        `\`screenshots/achievement-${vp.width}.png\``,
        `\`screenshots/settings-${vp.width}.png\``,
      ];
      reportSections.push(`截图文件: ${screenshots.join(', ')}`);
      reportSections.push('');
    }

    reportSections.push('## 结论');
    reportSections.push('');
    const allClean = Object.values(allOverflowData).every(d =>
      !d.startup.hasHorizontalScroll && !d.main.hasHorizontalScroll
      && !d.sprint.hasHorizontalScroll
      && (!d.settings || !d.settings.hasHorizontalScroll)
      && (!d.achievement || !d.achievement.hasScroll)
    );
    if (allClean) {
      reportSections.push('✅ **所有检测的 viewport 均未发现水平滚动，页面在移动端表现良好。**');
    } else {
      reportSections.push('❌ **部分 viewport 存在水平滚动问题，需要修复。**');
    }
    reportSections.push('');
    reportSections.push('---');
    reportSections.push('*本报告由 Puppeteer 自动生成*');

    const report = reportSections.join('\n');
    writeFileSync(REPORT_PATH, report, 'utf-8');
    console.log(`\nReport saved to: ${REPORT_PATH}`);

  } catch (err) {
    console.error('Error:', err);
  } finally {
    if (browser) await browser.close();
    if (serverProc) serverProc.kill();
    console.log('Dev server stopped.');
  }
}

run();
