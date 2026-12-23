import Component from '@glimmer/component';

export default class WidgetUserTypeCreationTrendComponent extends Component {
    get chartOptions() {
        return {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { color: '#9CA3AF' } },
                tooltip: { mode: 'index', intersect: false },
            },
            scales: {
                x: { stacked: true, grid: { display: false }, ticks: { color: '#9CA3AF', maxRotation: 0, autoSkipPadding: 8, font: { size: 10 } } },
                y: { stacked: true, ticks: { color: '#9CA3AF', precision: 0, font: { size: 10 } }, grid: { color: 'rgba(156, 163, 175, 0.15)' } },
            },
        };
    }
}
