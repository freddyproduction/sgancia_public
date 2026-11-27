from app.ocr import parse_tsv


def test_ocr_groups_words_extracts_items_and_prefers_total_line():
    tsv='level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tconf\ttext\n'
    tsv+='5\t1\t1\t1\t1\t1\t92\tPasta\n'
    tsv+='5\t1\t1\t1\t1\t2\t88\t12,50\n'
    tsv+='5\t1\t1\t1\t2\t1\t94\tTOTALE\n'
    tsv+='5\t1\t1\t1\t2\t2\t96\t12,50\n'
    result=parse_tsv(tsv)
    assert result['total']=='12.50'
    assert result['items']==[{'description':'Pasta','amount':'12.50','confidence':90}]
    assert [line['text'] for line in result['lines']]==['Pasta 12,50','TOTALE 12,50']


def test_ocr_amount_parser_preserves_thousand_and_decimal_separators():
    tsv='level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tconf\ttext\n'
    tsv+='5\t1\t1\t1\t1\t1\t90\tTotale\n'
    tsv+='5\t1\t1\t1\t1\t2\t90\t1.234,50\n'
    assert parse_tsv(tsv)['total']=='1234.50'
