import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { useMeta } from '../MetaContext.jsx';

const ROW = 34;
const LABEL_WIDTH = 150;
const NOTE_WIDTH = 190;

// Team gap view: one bar per skill the venture needs. The outline shows the level
// the roles require, the filled part shows the best level anyone in the team has.
// Drawn with d3; the same facts are also written out as text below the chart.
export function TeamGaps({ gaps }) {
  const ref = useRef(null);
  const { skillLevels } = useMeta();

  useEffect(() => {
    const svgEl = ref.current;
    if (!svgEl) return;
    const width = svgEl.parentElement.clientWidth || 640;
    const height = gaps.skills.length * ROW + 28;
    const svg = d3.select(svgEl).attr('viewBox', `0 0 ${width} ${height}`).attr('height', height);
    svg.selectAll('*').remove();

    const x = d3.scaleLinear().domain([0, 4]).range([LABEL_WIDTH, Math.max(LABEL_WIDTH + 120, width - NOTE_WIDTH)]);

    // Level names along the top, with light guide lines.
    const axis = svg.append('g').attr('class', 'gap-axis');
    [1, 2, 3, 4].forEach((lvl) => {
      axis.append('line').attr('x1', x(lvl)).attr('x2', x(lvl)).attr('y1', 20).attr('y2', height).attr('class', 'gap-grid');
      axis.append('text').attr('x', x(lvl)).attr('y', 12).attr('text-anchor', 'end').attr('class', 'gap-tick').text(skillLevels[lvl]);
    });

    const rows = svg.selectAll('g.gap-row').data(gaps.skills).join('g')
      .attr('class', (d) => `gap-row ${d.covered ? 'is-covered' : d.team_level > 0 ? 'is-partial' : 'is-missing'}`)
      .attr('transform', (d, i) => `translate(0, ${24 + i * ROW})`);

    rows.append('title').text((d) => `${d.name}: needs ${skillLevels[d.level]}, team has ${d.team_level ? skillLevels[d.team_level] : 'nobody'}`);
    rows.append('text').attr('x', LABEL_WIDTH - 10).attr('y', ROW / 2).attr('dy', '0.35em').attr('text-anchor', 'end').attr('class', 'gap-label').text((d) => d.name);
    // What is required: an outlined bar.
    rows.append('rect').attr('class', 'gap-need').attr('x', x(0)).attr('y', 7).attr('height', ROW - 14).attr('rx', 4)
      .attr('width', (d) => x(d.level) - x(0));
    // What the team has: a filled bar (capped at the required level so it reads as "how much of the need is met").
    rows.append('rect').attr('class', 'gap-have').attr('x', x(0)).attr('y', 7).attr('height', ROW - 14).attr('rx', 4)
      .attr('width', (d) => x(Math.min(d.team_level, d.level)) - x(0));
    rows.append('text').attr('x', (d) => x(d.level) + 10).attr('y', ROW / 2).attr('dy', '0.35em').attr('class', 'gap-note')
      .text((d) => (d.covered ? `✓ ${d.covered_by}` : d.team_level > 0 ? '~ level too low' : '✕ missing'));
  }, [gaps, skillLevels]);

  const open = gaps.roles.filter((r) => !r.filled);
  return (
    <div className="team-gaps">
      <ul className="team-roles">
        {gaps.roles.map((r) => (
          <li key={r.id} className={r.filled ? 'role-chip filled' : 'role-chip open'}>
            <strong>{r.title}</strong>: {r.filled ? r.member.name : 'unfilled'}
          </li>
        ))}
      </ul>
      {gaps.skills.length > 0 && (
        <figure className="gap-figure">
          <svg ref={ref} width="100%" role="img" aria-label="Required skills and how well the current team covers them" />
          <figcaption className="muted small">Outline: level the roles require. Filled: best level in the team so far.</figcaption>
        </figure>
      )}
      <p className="gap-summary">
        <strong>Unfilled roles:</strong> {open.length ? open.map((r) => r.title).join(', ') : 'none, every role is filled'}.
        <br />
        <strong>Skills still missing:</strong> {gaps.missing.length ? gaps.missing.join(', ') : 'none, the team covers every required skill'}.
      </p>
    </div>
  );
}
