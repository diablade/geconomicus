import { ChartConfiguration } from 'chart.js';
import { FEELING_DIMS, FeelingDimension, FeelingPoint } from './session-results.service';

/** Left ladder of the feelings chart, read top (+3, positive) to bottom (-3, negative). */
const FEELINGS_INTENSITIES = [
	'SURVEY.VERY',
	'SURVEY.ENOUGH',
	'SURVEY.LITTLE',
	'SURVEY.NUTRAL',
	'SURVEY.LITTLE',
	'SURVEY.ENOUGH',
	'SURVEY.VERYNOT',
];

/** Fixed colour per survey dimension so the same question keeps its colour across every fiche. */
const FEELING_COLORS = [
	'#2c7fb8',
	'#d97e12',
	'#2e7d32',
	'#b3261e',
	'#6a4c93',
	'#00897b',
	'#c2185b',
	'#5d4037',
	'#455a64',
	'#7cb342',
];

/**
 * One bubble per (dimension, answered value), its radius given by the caller.
 * The colour is fixed per dimension so the same question is the same colour in every chart.
 */
export const feelingsChartData = <P extends FeelingPoint>(
	dims: (Omit<FeelingDimension, 'points'> & { points: P[] })[],
	translate: (key: string) => string,
	radius: (point: P) => number
): ChartConfiguration<'bubble'>['data'] =>
	({
		datasets: dims.map((dim) => ({
			label: `${translate(dim.negative)} ↔ ${translate(dim.positive)}`,
			data: dim.points.map((point) => ({ ...point, r: radius(point) })),
			backgroundColor: FEELING_COLORS[FEELING_DIMS.findIndex((feeling) => feeling.key === dim.key)],
		})),
	}) as ChartConfiguration<'bubble'>['data'];

/**
 * Hidden linear axes carry the values ; the visible category axes only label them —
 * positive pole on top, negative pole at the bottom, intensity on the left.
 * Their ranges are half a slot wider than the data so bubbles land on label centres.
 */
export const feelingsChartOptions = <P extends FeelingPoint>(
	dims: Omit<FeelingDimension, 'points'>[],
	translate: (key: string) => string,
	tooltipLine: (point: P) => string
): ChartConfiguration<'bubble'>['options'] => ({
	responsive: true,
	maintainAspectRatio: false,
	animation: false,
	plugins: {
		legend: { display: false },
		tooltip: {
			callbacks: {
				title: (items) => String(items[0]?.dataset?.label ?? ''),
				label: (item) => {
					const point = item.raw as P;
					return `${tooltipLine(point)} · ${point.y > 0 ? '+' : ''}${point.y}`;
				},
			},
		},
	},
	scales: {
		x: { display: false, min: -0.5, max: dims.length - 0.5 },
		y: { display: false, type: 'linear', min: -3.5, max: 3.5 },
		xPositive: {
			position: 'top',
			type: 'category',
			labels: dims.map((d) => translate(d.positive)),
			grid: { display: false },
		},
		xNegative: {
			position: 'bottom',
			type: 'category',
			labels: dims.map((d) => translate(d.negative)),
			grid: { display: false },
		},
		yIntensity: {
			position: 'left',
			type: 'category',
			labels: FEELINGS_INTENSITIES.map((key) => translate(key)),
		},
	},
});
