"""
Colours and style of every figure.

The colours are four of those of Okabe and Ito, which colour-blind readers can tell apart,
https://jfly.uni-koeln.de/color/. Their black is softened. The other four are left out, because in
black and white print they look like one of these or vanish. Orange is pale on white, so it suits
bars and markers better than thin lines.
"""
import matplotlib.pyplot as plt

BLACK = "#1f1f1f"  # the reference, and text
BLUE = "#0072B2"
ORANGE = "#E69F00"
GREEN = "#009E73"

MUTED = "#52514e"  # axes and their labels
GRID = "#e1e0d9"


def use_plot_style() -> None:
    plt.rcParams.update({
        "font.size": 10, "text.color": BLACK, "axes.labelcolor": BLACK, "axes.edgecolor": MUTED,
        "xtick.color": MUTED, "ytick.color": MUTED, "axes.spines.top": False,
        "axes.spines.right": False, "axes.grid": True, "axes.grid.axis": "y", "grid.color": GRID,
        "axes.axisbelow": True, "legend.frameon": False, "figure.constrained_layout.use": True,
        "figure.dpi": 110})
