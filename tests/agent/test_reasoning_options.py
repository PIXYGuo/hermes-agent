"""models.dev reasoning_options parsing and effort clamping."""

from unittest.mock import patch

from agent.models_dev import (
    clamp_reasoning_effort,
    get_model_capabilities,
    parse_reasoning_options,
)


def test_parse_missing_options_is_unknown():
    efforts, thinking_off = parse_reasoning_options({"reasoning": True})
    assert efforts is None
    assert thinking_off is False


def test_parse_empty_options_means_no_dial():
    efforts, thinking_off = parse_reasoning_options(
        {"reasoning": True, "reasoning_options": []}
    )
    assert efforts == ()
    assert thinking_off is False


def test_parse_grok_46_style_list():
    efforts, thinking_off = parse_reasoning_options(
        {
            "reasoning": True,
            "reasoning_options": [
                {"type": "effort", "values": ["low", "medium", "high", "xhigh"]}
            ],
        }
    )
    assert efforts == ("low", "medium", "high", "xhigh")
    assert thinking_off is False


def test_parse_toggle_and_none_enable_thinking_off():
    efforts, thinking_off = parse_reasoning_options(
        {
            "reasoning": True,
            "reasoning_options": [
                {"type": "toggle"},
                {"type": "effort", "values": ["none", "low", "high", "max"]},
            ],
        }
    )
    assert efforts == ("low", "high", "max")
    assert thinking_off is True


def test_clamp_keeps_supported_and_nearest_neighbor():
    allowed = ("low", "medium", "high", "xhigh")
    assert clamp_reasoning_effort("high", allowed) == "high"
    assert clamp_reasoning_effort("xhigh", allowed) == "xhigh"
    assert clamp_reasoning_effort("max", allowed) == "xhigh"
    assert clamp_reasoning_effort("ultra", allowed) == "xhigh"
    assert clamp_reasoning_effort("minimal", allowed) == "low"
    assert clamp_reasoning_effort("bogus", allowed) == "high"
    assert clamp_reasoning_effort("high", ()) is None


def test_get_model_capabilities_reads_reasoning_options():
    registry = {
        "xai": {
            "models": {
                "grok-4.6": {
                    "reasoning": True,
                    "reasoning_options": [
                        {"type": "effort", "values": ["low", "medium", "high", "xhigh"]}
                    ],
                    "limit": {"context": 500000, "output": 1000},
                }
            }
        }
    }
    with patch("agent.models_dev.fetch_models_dev", return_value=registry):
        meta = get_model_capabilities("xai-oauth", "grok-4.6")
    assert meta is not None
    assert meta.supports_reasoning is True
    assert meta.reasoning_efforts == ("low", "medium", "high", "xhigh")
    assert meta.thinking_off is False


def test_inventory_capabilities_carry_dial():
    from hermes_cli.inventory import _apply_capabilities

    rows = [{"slug": "xai-oauth", "models": ["grok-4.6"]}]
    registry = {
        "xai": {
            "models": {
                "grok-4.6": {
                    "reasoning": True,
                    "reasoning_options": [
                        {"type": "effort", "values": ["low", "medium", "high", "xhigh"]}
                    ],
                    "limit": {"context": 500000, "output": 1000},
                }
            }
        }
    }
    with patch("agent.models_dev.fetch_models_dev", return_value=registry):
        _apply_capabilities(rows)
    cap = rows[0]["capabilities"]["grok-4.6"]
    assert cap["reasoning"] is True
    assert cap["reasoning_efforts"] == ["low", "medium", "high", "xhigh"]
    assert cap["thinking_off"] is False
    assert cap["fast"] is False
