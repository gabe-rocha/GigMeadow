// node tools/build-pages.mjs regenerates the five flat, public guide pages.
// Keep perishable details out of the markup. pages.js checks each opening first.
import {writeFileSync} from 'node:fs';
import {readBoard,validate} from './check.mjs';

const guides=[
  {
    type:'game',slug:'unreal-engine-developer',role:'Unreal Engine',accent:'developer',
    title:'Unreal Engine developer jobs in AI training',
    intro:'Show how you found a gameplay bug, traced it across C++ and Blueprints, and proved the fix worked.',
    idea:'Build a tiny replayable bug report',
    why:'An AI reviewer needs to explain why a plausible code change breaks a game. A short clip paired with a reproducible test gives a reviewer a way to check your reasoning.',
    steps:[
      ['Pick one input.','Try a double jump that sometimes grants a third jump. Record the input sequence, the expected jump count and what actually happened.'],
      ['Trace the state.','Show where C++ updates the counter and where a Blueprint reads it. Mark the first point at which the actual value differs from the expected one.'],
      ['Repeat the test.','Run the same sequence after the change. Add a second case where the character lands and should regain both jumps.']
    ],
    example:'I pressed jump three times before landing. The first clip shows three jumps. With the fix, only the first two inputs trigger a jump, and landing restores both charges.',
    check:'Link directly to the relevant code or a readable Blueprint screenshot. Open the link in a signed-out browser. If the project belongs to a client, recreate the bug in a small project you own.'
  },
  {
    type:'art',slug:'technical-3d-artist',role:'Technical',accent:'3D artist',
    title:'Technical 3D artist jobs in AI simulation',
    intro:'Turn a single Blender or CAD asset into a portfolio example that demonstrates scale, surface detail and reliable collisions.',
    idea:'Put one asset through a simulation',
    why:'A chair makes a good test case. A render shows the shape, but a simulation can reveal that the collision mesh blocks the open space between the legs.',
    steps:[
      ['Start with one measurement.','Measure the seat height. Add the reference photo, the real measurement and a screen capture of the imported dimensions in your engine.'],
      ['Make the surface readable.','Use a close-up under neutral light to show the finish. Label the texture channels you supplied so the reviewer can inspect the result.'],
      ['Test the empty space.','Show the collision shapes as an overlay. Roll a small ball between the chair legs, then drop it onto the seat and record both outcomes.']
    ],
    example:'The ball stopped in the gap under the seat. The original collider covered the whole chair. After I split it into separate shapes for each leg and the seat, the ball rolled through.',
    check:'List the engine version, export format and workstation you used. Check the project’s graphics card and operating system requirements before preparing a custom sample.'
  },
  {
    type:'gpu',slug:'gpu-programmer',role:'GPU',accent:'programmer',
    title:'GPU programmer jobs for AI model training',
    intro:'Prepare a small CUDA, WebGPU or shader example that shows which optimization worked and how you verified the result.',
    idea:'Explain a speedup someone can reproduce',
    why:'A fast kernel can produce incorrect output. Give the reviewer a simple reference implementation, one meaningful optimization and enough timing detail to repeat the comparison.',
    steps:[
      ['Create a reference result.','Pick a small operation such as an array reduction. Compare the GPU result to a CPU version and explain the tolerance you chose.'],
      ['Change one thing.','Keep the input, device and build settings fixed. Show the code change and state whether your timing includes data transfers.'],
      ['Check awkward sizes.','Repeat the test with an input that leaves a partially filled block. Report a typical run time across several runs and the largest numerical error.']
    ],
    example:'The first version passed with 1,024 elements but missed the last value with 1,025. I added that size to the test suite before comparing the two kernels.',
    check:'Ask what counts as an accepted submission and whether revisions are paid. When pay depends on acceptance, include time spent reproducing issues, documenting tests and revising work in your estimate.'
  },
  {
    type:'media',slug:'media-programmer',role:'Media',accent:'programmer',
    title:'Media programmer jobs in AI evaluation',
    intro:'Use a short audio, video or graphics sample to show how you test a media tool and explain a failed export.',
    idea:'Make a test file that catches a real error',
    why:'A reviewer can learn a lot from a ten-second clip. A flash and a synchronized click give you a known starting point for testing whether a media tool keeps sound and picture aligned.',
    steps:[
      ['Create two markers.','Put a flash and click near the beginning and another pair near the end. Record the exact frame numbers, frame rate and audio sample rate.'],
      ['Automate one export.','Include a short script or command that runs the conversion. Supply the tool version and an input file you have permission to share.'],
      ['Measure the offset.','Check the flash against the audio waveform at both markers. Report the difference in frames and define the largest offset your test accepts.']
    ],
    example:'At 30 frames per second, the first marker lined up. The last click played three frames late, a delay of 100 milliseconds. The export failed my one-frame tolerance.',
    check:'Check the time commitment and how the platform handles rejected work. For a task-based offer, divide the payment for accepted tasks by all the hours you spent, including revisions.'
  },
  {
    type:'code',slug:'ai-output-evaluator',role:'AI output',accent:'evaluator',
    title:'AI output evaluation jobs for software developers',
    intro:'Show how you check an AI-generated spreadsheet, spot a misleading result and explain the correction in plain language.',
    idea:'Review a workbook with a known answer',
    why:'A polished report can hide a bad formula. Build a tiny workbook with invented data so a reviewer can follow each value from the source rows to the final recommendation.',
    steps:[
      ['Choose a clear rule.','Create three orders worth $20, $30 and $50. Mark the middle one as canceled. Ask for the value of completed orders only.'],
      ['Check the calculation.','Work out the expected total by hand. Inspect the formula and point to the row that explains any difference.'],
      ['Test a new input.','Switch the canceled order to completed and check that the total updates. Change it back and confirm the original answer returns.']
    ],
    example:'The report shows $100 in completed orders. It includes a canceled $30 order, so the correct figure is $70. I filtered the total by status and checked it again after changing the order.',
    check:'Confirm which applications, subscription tiers and accounts the project requires. Check the expected hours before paying for software, especially if assignments arrive only when a team has work available.'
  }
];

const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const base='https://gigmeadow.com';
function render(g,j){
  const title=esc(g.title)+' | GigMeadow',url=base+'/'+g.slug;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#f7faf9">
  <title>${title}</title>
  <meta name="description" content="${esc(g.intro)}">
  <link rel="canonical" href="${url}">
  <link rel="icon" type="image/svg+xml" href="/sprout.svg">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${esc(g.intro)}">
  <meta property="og:type" content="article">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${base}/meadow.jpg">
  <meta property="og:image:alt" content="GigMeadow’s rolling green hills">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="stylesheet" href="/board.css?v=3">
  <link rel="stylesheet" href="/pages.css?v=1">
  <script src="/roles.js?v=1" defer></script>
  <script src="/feed.js?v=3" defer></script>
  <script src="/pages.js?v=1" defer></script>
  <script src="/measure.js?v=1" defer></script>
</head>
<body>
  <a class="skip" href="#main">Skip to guide</a>
  <header>
    <div class="head wrap">
      <a class="brand" href="/" aria-label="GigMeadow home"><img src="/sprout.svg" alt="" width="39" height="39">GigMeadow</a>
      <a class="back" href="/">Browse jobs <span aria-hidden="true">→</span></a>
    </div>
  </header>
  <main id="main">
    <div class="guide-banner">
      <div class="wrap">
        <p class="eyebrow">Remote AI jobs <span aria-hidden="true">/</span> Portfolio guide</p>
        <h1>${esc(g.role)} <em>${esc(g.accent)}</em></h1>
        <p class="intro">${esc(g.intro)}</p>
      </div>
    </div>
    <div class="wrap columns">
      <aside class="opening" data-job="${j.id}" aria-labelledby="opening-title">
        <h2 id="opening-title">Job via OpenTrain</h2>
        <p id="availability" role="status">Enable JavaScript to check this opening.</p>
        <div id="offer" hidden data-nosnippet>
          <h3 id="name"></h3>
          <div class="rate"><strong id="pay"></strong><p id="terms"></p></div>
          <p id="schedule"></p>
          <details><summary id="country-label">Eligible countries</summary><p id="countries-list"></p></details>
          <details><summary>Work and requirements</summary><p id="work"></p><ul id="needs"></ul></details>
          <a class="solid" id="apply" data-provider="opentrain" target="_blank" rel="noopener noreferrer">Apply on OpenTrain <span aria-hidden="true">↗</span><span class="sr"> (opens in a new tab)</span></a>
          <p class="fine">Confirm the latest terms with OpenTrain. GigMeadow receives no fee for this opening.</p>
        </div>
        <a class="board-link" href="/">See all jobs on GigMeadow <span aria-hidden="true">→</span></a>
      </aside>
      <article>
        <h2>${esc(g.idea)}</h2>
        <p>${esc(g.why)}</p>
        <ol>${g.steps.map(([label,copy])=>`
          <li><strong>${esc(label)}</strong> ${esc(copy)}</li>`).join('')}
        </ol>
        <section class="example">
          <h3>Example review note</h3>
          <p>“${esc(g.example)}”</p>
        </section>
        <h3>Before you apply</h3>
        <p>${esc(g.check)}</p>
      </article>
    </div>
    <section class="wrap related" aria-labelledby="more">
      <h2 id="more">More portfolio guides</h2>
      <div>${guides.filter(t=>t!==g).map(t=>`
        <a href="/${t.slug}">${esc(t.role)} ${esc(t.accent)} <span aria-hidden="true">→</span></a>`).join('')}
      </div>
    </section>
  </main>
  <footer class="wrap">
    <p>© 2026 GigMeadow</p>
    <a href="/">Remote AI job board</a>
    <a href="/privacy">Privacy &amp; referrals</a>
  </footer>
</body>
</html>
`;
}

const data=readBoard();
validate(data);
for(const guide of guides){
  const matches=data.jobs.filter(j=>j.type===guide.type);
  if(matches.length!==1)throw Error('Review the job mapped to '+guide.slug);
  writeFileSync(new URL('../dist/'+guide.slug+'.html',import.meta.url),render(guide,matches[0]));
}
